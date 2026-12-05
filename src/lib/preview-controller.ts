import { withBase } from './paths';
import {
  createSandboxToken,
  isValidOpaqueSandboxEvent,
  parseSandboxMessage,
  SANDBOX_CHANNEL,
  type SandboxOutboundMessage,
} from './sandbox';

export interface SandboxMountOptions {
  container: HTMLElement;
  baseUrl: string;
  code: string;
  onStateChange?: (state: { paused: boolean; started: boolean }) => void;
  onError?: (message: string) => void;
}

const p5LibraryCache = new Map<string, Promise<Blob>>();

function fetchP5Library(url: string): Promise<Blob> {
  const cached = p5LibraryCache.get(url);
  if (cached) return cached;

  const request = fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(`No se pudo cargar p5.js (HTTP ${response.status}).`);
    }
    return response.blob();
  });
  p5LibraryCache.set(url, request);
  void request.catch(() => {
    if (p5LibraryCache.get(url) === request) p5LibraryCache.delete(url);
  });
  return request;
}

export class SandboxPreviewController {
  private container: HTMLElement;
  private baseUrl: string;
  private code: string;
  private onStateChange?: (state: { paused: boolean; started: boolean }) => void;
  private onError?: (message: string) => void;

  private iframe: HTMLIFrameElement | null = null;
  private token = '';
  private paused = false;
  private started = false;
  private pendingCaptureResolve: ((res: { ok: true; dataUrl: string } | { ok: false; error: string }) => void) | null =
    null;
  private messageListener: ((event: MessageEvent) => void) | null = null;

  constructor(options: SandboxMountOptions) {
    this.container = options.container;
    this.baseUrl = options.baseUrl;
    this.code = options.code;
    this.onStateChange = options.onStateChange;
    this.onError = options.onError;
  }

  public mount(): void {
    this.destroy();

    this.token = createSandboxToken();
    this.paused = false;
    this.started = false;
    this.onStateChange?.({ paused: false, started: false });

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.setAttribute('title', 'Vista previa aislada del sketch p5.js');

    const parentOrigin = encodeURIComponent(window.location.origin);
    iframe.src = `${withBase('preview-sandbox.html', this.baseUrl)}#token=${this.token}&parentOrigin=${parentOrigin}`;

    this.messageListener = (event: MessageEvent) => {
      if (!isValidOpaqueSandboxEvent(event, this.iframe)) return;
      const msg = parseSandboxMessage(event.data, this.token);
      if (!msg) return;

      switch (msg.type) {
        case 'library-request': {
          const requestToken = this.token;
          void fetchP5Library(withBase('vendor/p5.min.js', this.baseUrl))
            .then((library) => {
              if (this.token !== requestToken) return;
              this.send({
                channel: SANDBOX_CHANNEL,
                token: requestToken,
                type: 'load-library',
                library,
              });
            })
            .catch((err: unknown) => {
              if (this.token !== requestToken) return;
              this.onError?.(
                err instanceof Error ? err.message : 'No se pudo cargar la librería p5.js.',
              );
            });
          break;
        }
        case 'ready':
          this.send({ channel: SANDBOX_CHANNEL, token: this.token, type: 'run', code: this.code });
          break;
        case 'started':
          this.started = true;
          this.onStateChange?.({ paused: this.paused, started: true });
          break;
        case 'paused':
          this.paused = msg.paused;
          this.onStateChange?.({ paused: this.paused, started: this.started });
          break;
        case 'error':
          this.onError?.(msg.message);
          break;
        case 'capture-result':
          if (this.pendingCaptureResolve) {
            const resolve = this.pendingCaptureResolve;
            this.pendingCaptureResolve = null;
            if (msg.ok) {
              resolve({ ok: true, dataUrl: msg.dataUrl });
            } else {
              resolve({ ok: false, error: msg.error });
            }
          }

          break;
      }
    };

    window.addEventListener('message', this.messageListener);
    this.iframe = iframe;
    this.container.textContent = '';
    this.container.appendChild(iframe);
  }

  public setCode(nextCode: string): void {
    this.code = nextCode;
    this.mount();
  }

  public togglePause(): void {
    if (!this.iframe) return;
    if (this.paused) {
      this.send({ channel: SANDBOX_CHANNEL, token: this.token, type: 'resume' });
    } else {
      this.send({ channel: SANDBOX_CHANNEL, token: this.token, type: 'pause' });
    }
  }

  public restart(): void {
    this.mount();
  }

  public captureCanvas(): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
    if (!this.iframe || !this.iframe.contentWindow) {
      return Promise.resolve({
        ok: false,
        error: 'Primero ejecuta la vista previa del sketch antes de capturar la miniatura.',
      });
    }

    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        if (this.pendingCaptureResolve) {
          this.pendingCaptureResolve = null;
          resolve({
            ok: false,
            error: 'La captura del canvas tardó demasiado o el sandbox no respondió.',
          });
        }
      }, 3000);

      this.pendingCaptureResolve = (res) => {
        window.clearTimeout(timeout);
        resolve(res);
      };

      this.send({ channel: SANDBOX_CHANNEL, token: this.token, type: 'capture' });
    });
  }

  public destroy(): void {
    if (this.pendingCaptureResolve) {
      this.pendingCaptureResolve({
        ok: false,
        error: 'Vista previa cerrada antes de completar la captura.',
      });
      this.pendingCaptureResolve = null;
    }

    if (this.iframe) {
      this.send({ channel: SANDBOX_CHANNEL, token: this.token, type: 'dispose' });
      try {
        this.iframe.src = 'about:blank';
      } catch {
        // Ignorar al desmontar
      }
      this.iframe.remove();
      this.iframe = null;
    }

    if (this.messageListener) {
      window.removeEventListener('message', this.messageListener);
      this.messageListener = null;
    }

    this.container.textContent = '';
    this.paused = false;
    this.started = false;
  }

  private send(message: SandboxOutboundMessage): void {
    if (!this.iframe?.contentWindow) return;
    // Destino '*' requerido por la especificación cuando el iframe tiene origen opaco ("null"),
    // autenticado mediante el token aleatorio de sesión y la verificación de event.source.
    this.iframe.contentWindow.postMessage(message, '*');
  }
}

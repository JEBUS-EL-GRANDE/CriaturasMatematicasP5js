export const SANDBOX_CHANNEL = 'math-art-p5-sandbox';

export type SandboxInboundMessage =
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'library-request' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'ready' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'started' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'paused'; paused: boolean }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'error'; message: string }
  | {
      channel: typeof SANDBOX_CHANNEL;
      token: string;
      type: 'capture-result';
      ok: true;
      dataUrl: string;
    }
  | {
      channel: typeof SANDBOX_CHANNEL;
      token: string;
      type: 'capture-result';
      ok: false;
      error: string;
    };

export type SandboxOutboundMessage =
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'load-library'; library: Blob }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'run'; code: string }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'pause' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'resume' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'capture' }
  | { channel: typeof SANDBOX_CHANNEL; token: string; type: 'dispose' };

export function createSandboxToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function parseSandboxMessage(
  raw: unknown,
  expectedToken: string,
): SandboxInboundMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as Record<string, unknown>;
  if (msg.channel !== SANDBOX_CHANNEL) return null;
  if (typeof msg.token !== 'string' || msg.token !== expectedToken) return null;

  switch (msg.type) {
    case 'library-request':
      return { channel: SANDBOX_CHANNEL, token: expectedToken, type: 'library-request' };
    case 'ready':
      return { channel: SANDBOX_CHANNEL, token: expectedToken, type: 'ready' };
    case 'started':
      return { channel: SANDBOX_CHANNEL, token: expectedToken, type: 'started' };
    case 'paused':
      if (typeof msg.paused !== 'boolean') return null;
      return {
        channel: SANDBOX_CHANNEL,
        token: expectedToken,
        type: 'paused',
        paused: msg.paused,
      };
    case 'error':
      if (typeof msg.message !== 'string') return null;
      return {
        channel: SANDBOX_CHANNEL,
        token: expectedToken,
        type: 'error',
        message: msg.message.slice(0, 600),
      };
    case 'capture-result':
      if (msg.ok === true && typeof msg.dataUrl === 'string' && msg.dataUrl.startsWith('data:image/png;base64,')) {
        return {
          channel: SANDBOX_CHANNEL,
          token: expectedToken,
          type: 'capture-result',
          ok: true,
          dataUrl: msg.dataUrl,
        };
      }
      if (msg.ok === false && typeof msg.error === 'string') {
        return {
          channel: SANDBOX_CHANNEL,
          token: expectedToken,
          type: 'capture-result',
          ok: false,
          error: msg.error.slice(0, 400),
        };
      }
      return null;
    default:
      return null;
  }
}

export function isValidOpaqueSandboxEvent(
  event: MessageEvent,
  iframe: HTMLIFrameElement | null,
): boolean {
  if (!iframe || !iframe.contentWindow) return false;
  if (event.source !== iframe.contentWindow) return false;
  // Un iframe con sandbox="allow-scripts" (sin allow-same-origin) tiene origen opaco "null".
  return event.origin === 'null';
}

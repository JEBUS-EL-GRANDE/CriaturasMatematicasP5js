export interface CopyResult {
  ok: boolean;
  message: string;
}

export async function copyCodeToClipboard(code: string): Promise<CopyResult> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(code);
      return { ok: true, message: 'Código completo copiado al portapapeles.' };
    } catch {
      return {
        ok: false,
        message:
          'El navegador no permitió copiar automáticamente. Selecciona el código manualmente con Ctrl+C / Cmd+C.',
      };
    }
  }

  // Respaldo para contextos sin navigator.clipboard (p. ej. HTTP local sin localhost)
  try {
    const textarea = document.createElement('textarea');
    textarea.value = code;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, code.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (copied) {
      return { ok: true, message: 'Código completo copiado al portapapeles.' };
    }
  } catch {
    // Continúa al aviso de error
  }

  return {
    ok: false,
    message:
      'Tu navegador no permite copiar al portapapeles desde esta sesión. Selecciona el bloque de código manualmente.',
  };
}


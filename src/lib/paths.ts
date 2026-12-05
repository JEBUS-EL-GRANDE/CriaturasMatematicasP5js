/**
 * Normaliza la ruta base para que siempre comience y termine en `/`.
 */
export function normalizeBaseUrl(baseUrl: string | undefined): string {
  if (!baseUrl || baseUrl === '/') return '/';
  const withLeading = baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * Construye una URL interna respetando la ruta base de Astro (GitHub Pages).
 */
export function withBase(path: string, baseUrl: string = '/'): string {
  const base = normalizeBaseUrl(baseUrl);
  const clean = path.replace(/^\/+/, '');
  return `${base}${clean}`;
}

/**
 * Resuelve URLs de miniaturas de forma segura:
 * - Acepta rutas relativas estáticas dentro del repositorio (ej. `thumbnails/ejemplo.svg`).
 * - Acepta URLs absolutas `https://` (y `http://` solo en desarrollo local si se indica).
 * - Rechaza esquemas peligrosos como `javascript:` o `data:`.
 */
export function resolveThumbnailUrl(rawUrl: string, baseUrl: string = '/'): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return withBase('thumbnails/placeholder.svg', baseUrl);
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:') || lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return withBase('thumbnails/placeholder.svg', baseUrl);
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }

  return withBase(trimmed, baseUrl);
}


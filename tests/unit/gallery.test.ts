import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INITIAL_CATEGORIES, INITIAL_FIGURES } from '../../src/data/seed-examples';
import { normalizeBaseUrl, resolveThumbnailUrl, withBase } from '../../src/lib/paths';
import {
  createSandboxToken,
  parseSandboxMessage,
  SANDBOX_CHANNEL,
} from '../../src/lib/sandbox';
import {
  LIMITS,
  slugify,
  validateCategoryInput,
  validateFigureInput,
} from '../../src/lib/validation';

const rootDir = resolve(import.meta.dirname, '../..');

describe('Rutas base de GitHub Pages y miniaturas', () => {
  it('normaliza la ruta base con barra inicial y final', () => {
    expect(normalizeBaseUrl(undefined)).toBe('/');
    expect(normalizeBaseUrl('/')).toBe('/');
    expect(normalizeBaseUrl('arte-matematico')).toBe('/arte-matematico/');
    expect(normalizeBaseUrl('/arte-matematico')).toBe('/arte-matematico/');
    expect(normalizeBaseUrl('/arte-matematico/')).toBe('/arte-matematico/');
  });

  it('construye rutas internas y /admin/ respetando base path', () => {
    expect(withBase('admin/', '/mi-repo/')).toBe('/mi-repo/admin/');
    expect(withBase('/preview-sandbox.html', '/mi-repo/')).toBe('/mi-repo/preview-sandbox.html');
    expect(withBase('', '/mi-repo/')).toBe('/mi-repo/');
  });

  it('resuelve miniaturas relativas y rechaza esquemas data:/javascript:', () => {
    expect(resolveThumbnailUrl('thumbnails/mariposa-polar.svg', '/mi-repo/')).toBe(
      '/mi-repo/thumbnails/mariposa-polar.svg',
    );
    expect(resolveThumbnailUrl('https://example.com/thumb.png', '/mi-repo/')).toBe(
      'https://example.com/thumb.png',
    );
    expect(resolveThumbnailUrl('data:image/png;base64,AAA', '/mi-repo/')).toBe(
      '/mi-repo/thumbnails/placeholder.svg',
    );
    expect(resolveThumbnailUrl('javascript:alert(1)', '/mi-repo/')).toBe(
      '/mi-repo/thumbnails/placeholder.svg',
    );
  });
});


describe('Validación de categorías y figuras', () => {
  it('genera slugs limpios en español', () => {
    expect(slugify('Animales matemáticos')).toBe('animales-matematicos');
    expect(slugify('  Curvas & Rosas #1  ')).toBe('curvas-rosas-1');
  });

  it('valida categorías válidas e inválidas', () => {
    expect(validateCategoryInput({ name: 'Funciones', order: 1 }).valid).toBe(true);
    expect(validateCategoryInput({ name: '', order: 1 }).valid).toBe(false);
    expect(validateCategoryInput({ name: 'Funciones', order: -1 }).valid).toBe(false);
  });

  it('rechaza base64 y valida límites de figuras', () => {
    const valid = validateFigureInput({
      name: 'Rosa Polar',
      categoryId: 'figuras-abstractas',
      description: 'Descripción breve',
      code: 'function setup() {}',
      thumbnailUrl: 'thumbnails/rosa-maurer.svg',
      status: 'published',
    });
    expect(valid.valid).toBe(true);

    const base64 = validateFigureInput({
      name: 'Rosa Polar',
      categoryId: 'figuras-abstractas',
      description: '',
      code: 'function setup() {}',
      thumbnailUrl: 'data:image/png;base64,iVBORw0KGgo=',
      status: 'published',
    });
    expect(base64.valid).toBe(false);
    expect(base64.errors.thumbnailUrl).toContain('base64');

    const tooLong = validateFigureInput({
      name: 'Rosa Polar',
      categoryId: 'figuras-abstractas',
      description: '',
      code: 'x'.repeat(LIMITS.FIGURE_CODE_MAX + 1),
      thumbnailUrl: 'thumbnails/rosa-maurer.svg',
      status: 'draft',
    });
    expect(tooLong.valid).toBe(false);
  });
});

describe('Protocolo del sandbox p5.js', () => {
  it('acepta solo mensajes con canal y token válidos', () => {
    const token = createSandboxToken();
    expect(token).toHaveLength(32);

    expect(
      parseSandboxMessage(
        { channel: SANDBOX_CHANNEL, token, type: 'library-request' },
        token,
      ),
    ).toEqual({ channel: SANDBOX_CHANNEL, token, type: 'library-request' });

    expect(
      parseSandboxMessage({ channel: SANDBOX_CHANNEL, token, type: 'ready' }, token),
    ).toEqual({ channel: SANDBOX_CHANNEL, token, type: 'ready' });

    expect(
      parseSandboxMessage({ channel: SANDBOX_CHANNEL, token: 'otro-token', type: 'ready' }, token),
    ).toBeNull();

    expect(
      parseSandboxMessage(
        { channel: SANDBOX_CHANNEL, token, type: 'capture-result', ok: true, dataUrl: 'javascript:bad' },
        token,
      ),
    ).toBeNull();
  });

  it('preserva cadenas con </script> y saltos de línea sin alterarlos', () => {
    const rawCode = [
      'function setup() {',
      '  // texto peligroso: </script><img src=x onerror=alert(1)>',
      '  const etiqueta = "</script>";',
      '  createCanvas(400, 300);',
      '}',
    ].join('\n');

    expect(rawCode).toContain('</script>');
    expect(rawCode.split('\n')).toHaveLength(5);
    expect(
      validateFigureInput({
        name: 'Prueba caracteres especiales',
        categoryId: 'funciones',
        description: 'Incluye </script>',
        code: rawCode,
        thumbnailUrl: 'thumbnails/placeholder.svg',
        status: 'draft',
      }).valid,
    ).toBe(true);
  });

  it('verifica que los recursos del sandbox y las miniaturas iniciales existen en public/', () => {
    expect(existsSync(resolve(rootDir, 'public/preview-sandbox.html'))).toBe(true);
    expect(existsSync(resolve(rootDir, 'public/vendor/p5.min.js'))).toBe(true);
    expect(existsSync(resolve(rootDir, 'public/thumbnails/placeholder.svg'))).toBe(true);

    expect(INITIAL_CATEGORIES.map((c) => c.name)).toEqual([
      'Animales matemáticos',
      'Funciones',
      'Figuras abstractas',
    ]);

    for (const fig of INITIAL_FIGURES) {
      expect(existsSync(resolve(rootDir, 'public', fig.thumbnailUrl))).toBe(true);
      expect(fig.code.length).toBeGreaterThan(50);
    }
  });
});

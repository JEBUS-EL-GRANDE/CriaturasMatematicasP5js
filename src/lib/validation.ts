import type { FigureStatus, ValidationResult } from '../types/gallery';

export const LIMITS = {
  CATEGORY_ID_MAX: 60,
  CATEGORY_NAME_MAX: 60,
  FIGURE_ID_MAX: 80,
  FIGURE_NAME_MAX: 100,
  FIGURE_DESCRIPTION_MAX: 500,
  FIGURE_CODE_MAX: 50000,
  FIGURE_THUMBNAIL_URL_MAX: 500,
  ORDER_MAX: 10000,
} as const;

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITS.CATEGORY_ID_MAX);
}

export function isDisallowedThumbnailUri(url: string): boolean {
  const normalized = url.trim().toLowerCase();
  return (
    normalized.startsWith('data:') ||
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:')
  );
}

export function validateCategoryInput(input: {
  name: string;
  order: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();

  if (!name) {
    errors.name = 'El nombre de la categoría es obligatorio.';
  } else if (name.length > LIMITS.CATEGORY_NAME_MAX) {
    errors.name = `El nombre no puede superar ${LIMITS.CATEGORY_NAME_MAX} caracteres.`;
  } else if (!slugify(name)) {
    errors.name = 'El nombre debe incluir letras o números válidos.';
  }

  if (!Number.isInteger(input.order) || input.order < 0 || input.order > LIMITS.ORDER_MAX) {
    errors.order = `El orden debe ser un número entero entre 0 y ${LIMITS.ORDER_MAX}.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateFigureInput(input: {
  name: string;
  categoryId: string;
  description: string;
  code: string;
  thumbnailUrl: string;
  status: FigureStatus;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const categoryId = input.categoryId.trim();
  const description = input.description.trim();
  const code = input.code;
  const thumbnailUrl = input.thumbnailUrl.trim();

  if (!name) {
    errors.name = 'El nombre de la figura es obligatorio.';
  } else if (name.length > LIMITS.FIGURE_NAME_MAX) {
    errors.name = `El nombre no puede superar ${LIMITS.FIGURE_NAME_MAX} caracteres.`;
  }

  if (!categoryId) {
    errors.categoryId = 'Debes seleccionar una categoría.';
  } else if (categoryId.length > LIMITS.CATEGORY_ID_MAX) {
    errors.categoryId = 'El identificador de categoría es demasiado largo.';
  }

  if (description.length > LIMITS.FIGURE_DESCRIPTION_MAX) {
    errors.description = `La descripción no puede superar ${LIMITS.FIGURE_DESCRIPTION_MAX} caracteres.`;
  }

  if (!code.trim()) {
    errors.code = 'El código p5.js es obligatorio.';
  } else if (code.length > LIMITS.FIGURE_CODE_MAX) {
    errors.code = `El código no puede superar ${LIMITS.FIGURE_CODE_MAX} caracteres.`;
  }

  if (!thumbnailUrl) {
    errors.thumbnailUrl = 'La ruta o URL de la miniatura es obligatoria.';
  } else if (thumbnailUrl.length > LIMITS.FIGURE_THUMBNAIL_URL_MAX) {
    errors.thumbnailUrl = `La URL de miniatura no puede superar ${LIMITS.FIGURE_THUMBNAIL_URL_MAX} caracteres.`;
  } else if (isDisallowedThumbnailUri(thumbnailUrl)) {
    errors.thumbnailUrl =
      'No se permiten miniaturas base64 (data:) en Firestore ni esquemas inseguros. Usa una ruta estática en thumbnails/ o una URL https://.';
  }

  if (input.status !== 'published' && input.status !== 'draft') {
    errors.status = 'El estado debe ser published o draft.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}


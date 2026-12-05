export type FigureStatus = 'published' | 'draft';

export interface Category {
  id: string;
  name: string;
  slug: string;
  order: number;
  published: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Figure {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  code: string;
  thumbnailUrl: string;
  status: FigureStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}


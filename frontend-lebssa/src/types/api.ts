/** Enveloppes JSON uniformes renvoyées par le Backend API (`utils/api-response.ts`). */

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ValidationIssue {
  path: string;
  message: string;
}

/** Réponse paginée commune du Backend API (`utils/pagination.ts`). */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

import { HttpErrorResponse } from '@angular/common/http';

export const readCartApiError = (error: unknown, fallback: string): string => {
  if (!(error instanceof HttpErrorResponse)) return fallback;

  const body: unknown = error.error;
  if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
    const detail = 'detail' in body && typeof body.detail === 'string' ? body.detail : '';
    const code = 'code' in body && typeof body.code === 'string' ? body.code : '';
    if (detail) return detail;
    if (code === 'insufficient_stock') return 'The requested quantity exceeds available stock.';

    if ('errors' in body && typeof body.errors === 'object' && body.errors !== null) {
      const validationMessages = Object.values(body.errors)
        .filter((messages): messages is string[] => Array.isArray(messages))
        .flat()
        .filter((message): message is string => typeof message === 'string');
      if (validationMessages.length > 0) return validationMessages.join(' ');
    }
  }

  if (error.status === 401) return 'Your session has expired. Sign in again to access your cart.';
  return error.message || fallback;
};

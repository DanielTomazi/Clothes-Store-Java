import { HttpErrorResponse, HttpInterceptorFn, HttpResourceRef } from '@angular/common/http';
import { inject, linkedSignal, Signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Session } from './session';

/** Mantém o último resultado na tela enquanto o próximo carrega, sem piscar. */
export function latest<T>(resource: HttpResourceRef<T | undefined>): Signal<T | undefined> {
  return linkedSignal<T | undefined, T | undefined>({
    source: () => (resource.hasValue() ? resource.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });
}

/** Remove filtros vazios da query string. */
export function params(values: Record<string, string | number | null | undefined>) {
  return Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  ) as Record<string, string | number>;
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if ([0, 502, 503, 504].includes(error.status) && !error.error?.detail) {
      return 'Sem conexão com o servidor. Verifique se a API está no ar.';
    }
    if (error.error?.detail) return error.error.detail;
  }
  return 'Algo deu errado. Tente de novo em instantes.';
}

/** Mostra nos campos os erros de validação devolvidos pela API. */
export function showFieldErrors(form: FormGroup, error: unknown): void {
  const fields: Record<string, string> = (error as HttpErrorResponse)?.error?.fields ?? {};
  for (const [name, message] of Object.entries(fields)) {
    const control = form.get(name);
    control?.setErrors({ server: message });
    control?.markAsTouched();
  }
}

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(Session);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !request.url.startsWith('/api/auth/')) {
        session.user.set(null);
        router.navigateByUrl('/entrar');
      }
      return throwError(() => error);
    }),
  );
};

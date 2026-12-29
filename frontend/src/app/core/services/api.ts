import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

declare const process: { env: Record<string, string | undefined> } | undefined;

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly base = this.browser
    ? '/api/v1'
    : ((typeof process !== 'undefined' ? process.env['API_BASE_URL'] : undefined) ??
      'http://127.0.0.1:3000/api/v1');
  get<T>(path: string, query: Record<string, string | number | undefined> = {}): Promise<T> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params = params.set(key, value);
    });
    return firstValueFrom(this.http.get<T>(this.base + path, { params, withCredentials: true }));
  }
  post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.base + path, body, { withCredentials: true }));
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(this.base + path, body, { withCredentials: true }));
  }
  delete<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(this.base + path, { withCredentials: true }));
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status >= 500)
      return 'La boutique est momentanément indisponible. Veuillez réessayer.';
    const message: unknown = error.error?.message;
    if (Array.isArray(message)) return message.join(' · ');
    if (typeof message === 'string') return message;
    if (error.status === 401) return 'Votre session a expiré. Reconnectez-vous pour continuer.';
    if (error.status === 403) return 'Vous ne disposez pas des droits nécessaires.';
    if (error.status === 404) return 'Cet élément est introuvable.';
  }
  return error instanceof Error ? error.message : 'Une erreur est survenue. Veuillez réessayer.';
}

import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthResponse, User } from '../models/models';

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly user = signal<User | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');
  private refreshTask?: Promise<boolean>;
  private initialization?: Promise<void>;
  initialize(): Promise<void> {
    return (this.initialization ??= this.browser
      ? this.refresh().then(() => undefined)
      : Promise.resolve());
  }
  async login(email: string, password: string): Promise<void> {
    this.accept(
      await firstValueFrom(
        this.http.post<AuthResponse>(
          '/api/v1/auth/login',
          { email, password },
          { withCredentials: true },
        ),
      ),
    );
  }
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }): Promise<void> {
    this.accept(
      await firstValueFrom(
        this.http.post<AuthResponse>('/api/v1/auth/register', data, { withCredentials: true }),
      ),
    );
  }
  refresh(): Promise<boolean> {
    if (!this.browser) return Promise.resolve(false);
    if (this.refreshTask) return this.refreshTask;
    this.refreshTask = firstValueFrom(
      this.http.post<AuthResponse>('/api/v1/auth/refresh', {}, { withCredentials: true }),
    )
      .then((response) => {
        this.accept(response);
        return true;
      })
      .catch(() => {
        this.clear();
        return false;
      })
      .finally(() => {
        this.refreshTask = undefined;
      });
    return this.refreshTask;
  }
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/v1/auth/logout', {}, { withCredentials: true }));
    } finally {
      this.clear();
    }
  }
  clear(): void {
    this.accessToken.set(null);
    this.user.set(null);
  }
  private accept(response: AuthResponse): void {
    this.accessToken.set(response.accessToken);
    this.user.set(response.user);
  }
}

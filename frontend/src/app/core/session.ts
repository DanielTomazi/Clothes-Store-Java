import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Me, Permission } from './models';

@Injectable({ providedIn: 'root' })
export class Session {
  private http = inject(HttpClient);

  readonly user = signal<Me | null>(null);
  readonly storeName = signal('UniSales');
  /** Primeira tela que o cargo pode abrir. */
  readonly home = computed(() =>
    this.can('DASHBOARD') ? '/painel' : this.can('SALE') ? '/vender' : '/produtos',
  );

  can(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  async restore(): Promise<void> {
    try {
      this.user.set(await firstValueFrom(this.http.get<Me>('/api/auth/me')));
      this.loadStore();
    } catch {
      this.user.set(null);
    }
  }

  async login(username: string, password: string): Promise<void> {
    this.user.set(await firstValueFrom(this.http.post<Me>('/api/auth/login', { username, password })));
    this.loadStore();
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const body = { currentPassword, newPassword };
    this.user.set(await firstValueFrom(this.http.post<Me>('/api/auth/password', body)));
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', {}));
    this.user.set(null);
  }

  private loadStore(): void {
    this.http
      .get<{ storeName: string }>('/api/settings')
      .subscribe({ next: (s) => this.storeName.set(s.storeName), error: () => {} });
  }
}

export const signedIn: CanActivateFn = () => {
  const session = inject(Session);
  const user = session.user();
  return user && !user.mustChangePassword ? true : inject(Router).parseUrl('/entrar');
};

export const signedOut: CanActivateFn = () => {
  const session = inject(Session);
  const user = session.user();
  return !user || user.mustChangePassword ? true : inject(Router).parseUrl(session.home());
};

export const allows =
  (permission: Permission): CanActivateFn =>
  () => {
    const session = inject(Session);
    return session.can(permission) ? true : inject(Router).parseUrl(session.home());
  };

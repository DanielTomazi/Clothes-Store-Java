import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Activity } from './models';
import { Session } from './session';

/**
 * Notificações em tempo real por Server-Sent Events.
 *
 * Só a aba visível mantém a conexão: o navegador permite seis por site em HTTP/1.1, e abas
 * esquecidas abertas travariam o sistema. Ao voltar, a aba busca o que perdeu.
 */
@Injectable({ providedIn: 'root' })
export class Live {
  private http = inject(HttpClient);
  private session = inject(Session);
  private lastSeen = signal(Number(localStorage.getItem('unisales.lastSeen') ?? 0));
  private visible = signal(!document.hidden);
  private userId = computed(() => {
    const user = this.session.user();
    return user && !user.mustChangePassword ? user.id : null;
  });

  readonly activities = signal<Activity[]>([]);
  readonly unread = computed(() => this.activities().filter((a) => a.id > this.lastSeen()).length);
  readonly arrived = new Subject<Activity>();

  constructor() {
    document.addEventListener('visibilitychange', () => this.visible.set(!document.hidden));
    window.addEventListener('pagehide', () => this.visible.set(false));
    window.addEventListener('pageshow', () => this.visible.set(!document.hidden));

    effect((onCleanup) => {
      if (this.userId() === null) {
        this.activities.set([]);
        return;
      }
      if (!this.visible()) return;
      const request = this.http
        .get<Activity[]>('/api/activities')
        .subscribe({ next: (list) => this.activities.set(list), error: () => {} });
      const source = new EventSource('/api/activities/stream');
      source.addEventListener('activity', (event) => {
        const activity: Activity = JSON.parse(event.data);
        this.activities.update((all) => [activity, ...all.filter((a) => a.id !== activity.id)].slice(0, 30));
        this.arrived.next(activity);
      });
      // Sem esperar o próximo ciclo: ao sair, a página pode ser congelada antes dele.
      const leave = () => source.close();
      window.addEventListener('pagehide', leave);
      onCleanup(() => {
        request.unsubscribe();
        source.close();
        window.removeEventListener('pagehide', leave);
      });
    });
  }

  markSeen(): void {
    const newest = this.activities()[0]?.id ?? this.lastSeen();
    this.lastSeen.set(newest);
    localStorage.setItem('unisales.lastSeen', String(newest));
  }
}

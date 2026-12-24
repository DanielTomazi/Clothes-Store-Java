import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Live } from '../core/live';
import { Permission } from '../core/models';
import { Session } from '../core/session';
import { Theme } from '../core/theme';
import { Toasts } from '../core/toasts';
import { errorMessage } from '../core/http';
import { Icon, IconName } from '../ui/icon';
import { Logo } from '../ui/logo';
import { CommandPalette } from './command-palette';
import { Notifications } from './notifications';

const LINKS: { url: string; label: string; icon: IconName; needs?: Permission }[] = [
  { url: '/painel', label: 'Painel', icon: 'home', needs: 'DASHBOARD' },
  { url: '/vender', label: 'Vender', icon: 'bag', needs: 'SALE' },
  { url: '/vendas', label: 'Vendas', icon: 'receipt', needs: 'SALE' },
  { url: '/produtos', label: 'Produtos', icon: 'shirt' },
  { url: '/clientes', label: 'Clientes', icon: 'users', needs: 'CUSTOMER' },
  { url: '/cupons', label: 'Cupons', icon: 'coupon', needs: 'PRODUCT' },
  { url: '/equipe', label: 'Equipe', icon: 'team', needs: 'EMPLOYEE' },
  { url: '/ajustes', label: 'Ajustes', icon: 'settings' },
];

@Component({
  selector: 'app-shell',
  imports: [CommandPalette, Icon, Logo, Notifications, RouterLink, RouterLinkActive, RouterOutlet],
  host: { '(document:keydown)': 'shortcut($event)' },
  template: `
    <a class="skip" href="#conteudo" (click)="$event.preventDefault(); main.focus()">Pular para o conteúdo</a>

    <aside [class.open]="menu()">
      <div class="brand"><app-logo /><span class="truncate">{{ session.storeName() }}</span></div>
      <nav aria-label="Principal">
        @for (link of links(); track link.url) {
          <a [routerLink]="link.url" routerLinkActive="on" ariaCurrentWhenActive="page">
            <app-icon [name]="link.icon" /> {{ link.label }}
          </a>
        }
      </nav>
      <div class="me">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <span class="who">
          <strong class="truncate">{{ session.user()?.name }}</strong>
          <small class="truncate">{{ session.user()?.office }}</small>
        </span>
        <button class="icon-btn" aria-label="Sair" title="Sair" (click)="logout()"><app-icon name="logout" /></button>
      </div>
    </aside>
    @if (menu()) {
      <button class="veil" aria-label="Fechar menu" (click)="menu.set(false)"></button>
    }

    <div class="stage">
      <header>
        <span class="mobile-brand"><app-logo /><strong class="truncate">{{ session.storeName() }}</strong></span>
        <button class="finder" (click)="palette.set(true)">
          <app-icon name="search" /><span>Buscar na loja</span><kbd>Ctrl K</kbd>
        </button>
        <button
          class="icon-btn"
          [attr.aria-label]="theme.mode() === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'"
          (click)="theme.toggle($event)"
        >
          <app-icon [name]="theme.mode() === 'dark' ? 'sun' : 'moon'" />
        </button>
        <button
          class="icon-btn bell"
          [attr.aria-label]="'Notificações, ' + live.unread() + ' novas'"
          (click)="notices.set(true)"
        >
          <app-icon name="bell" />
          @if (live.unread()) {
            <span class="count num">{{ live.unread() > 9 ? '9+' : live.unread() }}</span>
          }
        </button>
      </header>
      <main id="conteudo" #main tabindex="-1"><router-outlet /></main>
    </div>

    <nav class="tabs" aria-label="Atalhos">
      @for (link of tabs(); track link.url) {
        <a [routerLink]="link.url" routerLinkActive="on" ariaCurrentWhenActive="page" [class.sell]="link.url === '/vender'">
          <app-icon [name]="link.icon" [size]="22" /><span>{{ link.label }}</span>
        </a>
      }
      <button (click)="menu.set(true)"><app-icon name="menu" [size]="22" /><span>Mais</span></button>
    </nav>

    @if (palette()) {
      <app-command-palette (closed)="palette.set(false)" />
    }
    @if (notices()) {
      <app-notifications (closed)="notices.set(false)" />
    }
  `,
  styleUrl: './shell.css',
})
export class Shell {
  protected session = inject(Session);
  protected live = inject(Live);
  protected theme = inject(Theme);
  private toasts = inject(Toasts);
  private router = inject(Router);

  protected menu = signal(false);
  protected palette = signal(false);
  protected notices = signal(false);

  protected links = computed(() => LINKS.filter((l) => !l.needs || this.session.can(l.needs)));
  protected tabs = computed(() => this.links().slice(0, 4));
  protected initials = computed(() => {
    const parts = (this.session.user()?.name ?? '').split(' ');
    return (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)![0] : '');
  });

  constructor() {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.menu.set(false));
    this.live.arrived.pipe(takeUntilDestroyed()).subscribe((activity) => {
      // As próprias vendas já têm confirmação no caixa.
      const mine = activity.message.startsWith(this.session.user()?.name ?? '\0');
      if (!mine && ['SALE_CREATED', 'SALE_CANCELLED', 'LOW_STOCK', 'GOAL_REACHED'].includes(activity.kind)) {
        this.toasts.info(activity.message);
      }
    });
  }

  protected shortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!document.querySelector('dialog[open]')) this.palette.set(true);
    }
  }

  protected async logout(): Promise<void> {
    try {
      await this.session.logout();
      this.router.navigateByUrl('/entrar');
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    }
  }
}

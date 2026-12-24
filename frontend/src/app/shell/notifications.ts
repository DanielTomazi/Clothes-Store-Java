import { Component, inject, output } from '@angular/core';
import { Router } from '@angular/router';
import { AgoPipe } from '../core/format';
import { Live } from '../core/live';
import { Activity, ActivityKind } from '../core/models';
import { Icon, IconName } from '../ui/icon';
import { Modal } from '../ui/modal';

const LOOK: Record<ActivityKind, { icon: IconName; url: string }> = {
  SALE_CREATED: { icon: 'bag', url: '/vendas' },
  SALE_CANCELLED: { icon: 'undo', url: '/vendas' },
  LOW_STOCK: { icon: 'alert', url: '/produtos' },
  PRODUCT_CREATED: { icon: 'shirt', url: '/produtos' },
  CUSTOMER_CREATED: { icon: 'user-plus', url: '/clientes' },
  GOAL_REACHED: { icon: 'target', url: '/painel' },
};

@Component({
  selector: 'app-notifications',
  imports: [AgoPipe, Icon, Modal],
  template: `
    <app-modal heading="Notificações" kind="side" (closed)="closed.emit()">
      <ul>
        @for (a of live.activities(); track a.id) {
          <li>
            <button (click)="open(a)">
              <span class="mark" [class]="a.kind"><app-icon [name]="look[a.kind].icon" [size]="18" /></span>
              <span class="text">{{ a.message }}<small class="muted">{{ a.moment | ago }}</small></span>
            </button>
          </li>
        } @empty {
          <li class="empty">
            <app-icon name="bell" [size]="30" />
            <strong>Tudo quieto por aqui</strong>
            Vendas, alertas de estoque e novos clientes aparecem nesta lista na hora em que acontecem.
          </li>
        }
      </ul>
    </app-modal>
  `,
  styles: `
    button {
      display: flex;
      gap: 0.9rem;
      width: calc(100% + 1.4rem);
      margin-inline: -0.7rem;
      padding: 0.7rem;
      border: 0;
      border-radius: 10px;
      background: none;
      text-align: left;
    }
    button:hover {
      background: var(--hover);
    }
    .mark {
      display: grid;
      place-items: center;
      flex: none;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: var(--primary-soft);
      color: var(--primary-ink);
    }
    .LOW_STOCK {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .SALE_CANCELLED {
      background: var(--danger-soft);
      color: var(--danger);
    }
    .GOAL_REACHED {
      background: var(--tape);
      color: var(--tape-ink);
    }
    small {
      display: block;
      font-size: 0.87rem;
    }
  `,
})
export class Notifications {
  protected live = inject(Live);
  private router = inject(Router);
  protected look = LOOK;
  closed = output<void>();

  constructor() {
    this.live.markSeen();
  }

  protected open(activity: Activity): void {
    this.closed.emit();
    this.router.navigate([LOOK[activity.kind].url], {
      queryParams: activity.targetId ? { id: activity.targetId } : {},
    });
  }
}

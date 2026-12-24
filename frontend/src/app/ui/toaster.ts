import { Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Toasts } from '../core/toasts';
import { Icon } from './icon';

@Component({
  selector: 'app-toaster',
  imports: [Icon],
  template: `
    <div #layer popover="manual" role="status" aria-live="polite">
      @for (toast of toasts.list(); track toast.id) {
        <p [class]="toast.kind">
          <app-icon [name]="toast.kind === 'good' ? 'check' : toast.kind === 'danger' ? 'error' : 'info'" />
          <span>{{ toast.text }}</span>
          <button aria-label="Dispensar aviso" (click)="toasts.close(toast.id)"><app-icon name="close" [size]="16" /></button>
        </p>
      }
    </div>
  `,
  styles: `
    div {
      position: fixed;
      inset: 0.4rem 0 auto;
      margin: 0 auto;
      padding: 0;
      border: 0;
      background: none;
      width: min(380px, calc(100vw - 2rem));
      overflow: visible;
    }
    p {
      display: flex;
      align-items: flex-start;
      gap: 0.7rem;
      margin-top: 0.6rem;
      padding: 0.85rem 0.9rem;
      border-radius: 12px;
      background: var(--night);
      border: 1px solid rgb(255 255 255 / 0.14);
      color: #f3f1ff;
      box-shadow: var(--shadow);
      animation: enter 0.35s var(--ease);
    }
    span {
      flex: 1;
    }
    .good > app-icon {
      color: #6fe0ab;
    }
    .danger > app-icon {
      color: #ff93a5;
    }
    .info > app-icon {
      color: var(--tape);
    }
    button {
      border: 0;
      background: none;
      color: inherit;
      padding: 4px;
      margin: -2px;
      opacity: 0.7;
    }
    @keyframes enter {
      from {
        opacity: 0;
        transform: translateY(-14px);
      }
    }
  `,
})
export class Toaster {
  protected toasts = inject(Toasts);
  private layer = viewChild.required<ElementRef<HTMLElement>>('layer');

  constructor() {
    // Reabrir o popover o coloca acima de qualquer janela que esteja aberta.
    effect(() => {
      const any = this.toasts.list().length > 0;
      const element = this.layer().nativeElement;
      if (element.matches(':popover-open')) element.hidePopover();
      if (any) element.showPopover();
    });
  }
}

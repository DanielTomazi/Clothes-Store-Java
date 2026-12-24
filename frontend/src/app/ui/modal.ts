import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';

/**
 * Janela sobre <dialog> nativo: foco preso, Esc e leitor de tela funcionam sem código extra.
 * No celular, os dois formatos viram uma folha que sobe da base.
 */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  template: `
    <dialog
      #dialog
      [class]="kind()"
      [attr.aria-label]="heading()"
      (cancel)="$event.preventDefault(); close()"
      (mousedown)="$event.target === dialog && close()"
    >
      <!-- O foco começa na janela, não no botão de fechar. -->
      <div class="frame" tabindex="-1" autofocus>
        <header>
          <h2>{{ heading() }}</h2>
          <button type="button" class="icon-btn" aria-label="Fechar" (click)="close()"><app-icon name="close" /></button>
        </header>
        <div class="body"><ng-content /></div>
        <ng-content select="footer" />
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      max-width: none;
      max-height: none;
      overflow: visible;
    }
    dialog::backdrop {
      background: rgb(12 9 30 / 0.5);
      animation: fade 0.2s;
    }
    .frame {
      display: flex;
      flex-direction: column;
      outline: 0;
      background: var(--surface);
      box-shadow: var(--shadow);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 0.8rem 0.6rem 1.4rem;
    }
    .body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 0.5rem 1.4rem 1.4rem;
    }
    :host ::ng-deep footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.6rem;
      padding: 0.9rem 1.4rem max(0.9rem, env(safe-area-inset-bottom));
      border-top: 1px solid var(--line);
    }
    .center {
      margin: auto;
      width: min(560px, calc(100vw - 2rem));
      animation: pop 0.28s var(--ease);
    }
    .center .frame {
      max-height: calc(100dvh - 3rem);
      border-radius: 18px;
    }
    .side {
      margin: 0 0 0 auto;
      width: min(520px, 100vw);
      height: 100dvh;
      animation: from-right 0.34s var(--ease);
    }
    .side .frame {
      height: 100%;
    }
    dialog.closing {
      opacity: 0;
      transition: opacity 0.14s;
    }
    @media (max-width: 640px) {
      .center,
      .side {
        margin: auto 0 0;
        width: 100vw;
        height: fit-content;
        animation: from-bottom 0.34s var(--ease);
      }
      .center .frame,
      .side .frame {
        height: auto;
        max-height: calc(100dvh - 2.5rem);
        border-radius: 20px 20px 0 0;
      }
    }
    @media (max-width: 640px) {
      :host ::ng-deep footer .btn {
        flex: 1 1 auto;
      }
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    @keyframes pop {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.98);
      }
    }
    @keyframes from-right {
      from {
        transform: translateX(100%);
      }
    }
    @keyframes from-bottom {
      from {
        transform: translateY(100%);
      }
    }
  `,
})
export class Modal {
  heading = input.required<string>();
  kind = input<'center' | 'side'>('center');
  closed = output<void>();
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  close(): void {
    this.dialog().nativeElement.classList.add('closing');
    setTimeout(() => this.closed.emit(), 140);
  }
}

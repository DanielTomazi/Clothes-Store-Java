import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BrlPipe, WhenPipe } from '../core/format';
import { errorMessage } from '../core/http';
import { Movement, MOVEMENTS, MovementType, Product } from '../core/models';
import { Session } from '../core/session';
import { Toasts } from '../core/toasts';
import { Garment } from '../ui/garment';
import { Icon } from '../ui/icon';
import { Modal } from '../ui/modal';

@Component({
  selector: 'app-product-details',
  imports: [BrlPipe, Garment, Icon, Modal, WhenPipe],
  template: `
    @let p = product();
    <app-modal [heading]="p.description" kind="side" (closed)="closed.emit()">
      <div class="hero">
        <app-garment [kind]="p.category.garment" [color]="p.color.hex" />
        <div class="tag">
          <span class="price num">{{ p.salePrice | brl }}</span>
          <span>{{ p.brand.name }}</span>
          <span>{{ p.color.name }}, tamanho {{ p.size }}</span>
          <span class="num">Código {{ p.id }}</span>
        </div>
      </div>
      <dl class="facts num">
        <div><dt>Em estoque</dt><dd [class.low]="p.lowStock">{{ p.quantity }}</dd></div>
        <div><dt>Mínimo</dt><dd>{{ p.minQuantity }}</dd></div>
        @if (p.costPrice !== null) {
          <div><dt>Custo</dt><dd>{{ p.costPrice | brl }}</dd></div>
          <div><dt>Margem</dt><dd>{{ margin() }}%</dd></div>
        }
      </dl>

      @if (session.can('PRODUCT')) {
        <h3>Movimentar estoque</h3>
        <form (submit)="$event.preventDefault(); move(amount.valueAsNumber, reason.value)">
          <div class="segmented" role="group" aria-label="Tipo de movimento">
            @for (t of types; track t.id) {
              <button type="button" [attr.aria-pressed]="type() === t.id" (click)="type.set(t.id)">{{ t.label }}</button>
            }
          </div>
          <div class="fields">
            <input
              #amount
              class="input"
              type="number"
              inputmode="numeric"
              min="0"
              required
              [attr.aria-label]="type() === 'ADJUSTMENT' ? 'Quantidade contada' : 'Quantidade'"
              [placeholder]="type() === 'ADJUSTMENT' ? 'Total contado' : 'Quantidade'"
            />
            <input #reason class="input" maxlength="160" aria-label="Observação" placeholder="Observação (opcional)" />
            <button class="btn primary" [disabled]="busy()">Registrar</button>
          </div>
        </form>

        <h3>Histórico</h3>
        <ul class="history">
          @for (m of movements.hasValue() ? movements.value() : []; track m.id) {
            <li>
              <span class="delta num" [class.plus]="m.delta > 0">{{ m.delta > 0 ? '+' : '' }}{{ m.delta }}</span>
              <span>
                {{ names[m.type] }}<small class="muted">{{ m.reason }}{{ m.reason ? ', ' : '' }}{{ m.userName }}, {{ m.moment | when }}</small>
              </span>
              <span class="muted num">{{ m.balance }}</span>
            </li>
          } @empty {
            <li class="muted">{{ movements.isLoading() ? 'Carregando...' : 'Nenhuma movimentação ainda.' }}</li>
          }
        </ul>
      }
      @if (session.can('PRODUCT')) {
        <footer>
          <button class="btn danger" (click)="remove.emit()"><app-icon name="trash" />Excluir</button>
          <button class="btn" (click)="copy.emit()"><app-icon name="copy" />Nova variação</button>
          <button class="btn primary" (click)="edit.emit()"><app-icon name="edit" />Editar</button>
        </footer>
      }
    </app-modal>
  `,
  styles: `
    .hero {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1.5rem;
      padding: 1.4rem 1rem;
      border-radius: var(--radius);
      background: var(--surface-2);
    }
    app-garment {
      width: 190px;
      min-width: 110px;
      flex: 0 1 auto;
    }
    /* Etiqueta de loja presa na peça. */
    .tag {
      position: relative;
      display: grid;
      flex: none;
      padding: 2rem 1.1rem 1rem;
      border-radius: 12px 12px 6px 6px;
      background: #fffdf5;
      color: #25212f;
      font-size: 0.9rem;
      font-stretch: 88%;
      transform: rotate(4deg);
      transform-origin: 50% 14px;
      box-shadow: 0 6px 18px -8px rgb(23 20 46 / 0.45);
      animation: swing 1.4s var(--ease);
    }
    .tag::before {
      content: '';
      position: absolute;
      top: 10px;
      left: 50%;
      width: 12px;
      height: 12px;
      margin-left: -6px;
      border-radius: 50%;
      background: var(--surface-2);
      box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.35);
    }
    .price {
      font-size: 1.5rem;
      font-weight: 700;
      font-stretch: 100%;
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
      gap: 0.8rem;
      margin: 1.2rem 0 1.6rem;
    }
    dt {
      color: var(--muted);
      font-size: 0.9rem;
    }
    dd {
      font-size: 1.2rem;
      font-weight: 650;
    }
    .low {
      color: var(--warn);
    }
    h3 {
      margin-bottom: 0.7rem;
    }
    form {
      margin-bottom: 1.7rem;
    }
    .fields {
      display: grid;
      grid-template-columns: 130px 1fr auto;
      gap: 0.5rem;
      margin-top: 0.7rem;
    }
    .history li {
      display: flex;
      gap: 0.9rem;
      padding: 0.6rem 0;
      border-top: 1px solid var(--line);
    }
    .history li > :nth-child(2) {
      flex: 1;
    }
    small {
      display: block;
    }
    .delta {
      min-width: 38px;
      font-weight: 700;
      color: var(--danger);
    }
    .plus {
      color: var(--good);
    }
    @keyframes swing {
      0% {
        transform: rotate(-9deg);
      }
      40% {
        transform: rotate(9deg);
      }
      70% {
        transform: rotate(1deg);
      }
    }
    @media (max-width: 520px) {
      .fields {
        grid-template-columns: 1fr 1fr;
      }
      .fields .btn {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class ProductDetails {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  protected session = inject(Session);
  product = input.required<Product>();
  closed = output<void>();
  edit = output<void>();
  copy = output<void>();
  remove = output<void>();
  changed = output<Product>();

  protected readonly names = MOVEMENTS;
  protected readonly types: { id: MovementType; label: string }[] = [
    { id: 'ENTRY', label: 'Entrada' },
    { id: 'LOSS', label: 'Perda' },
    { id: 'ADJUSTMENT', label: 'Contagem' },
  ];
  protected type = signal<MovementType>('ENTRY');
  protected busy = signal(false);
  protected movements = httpResource<Movement[]>(() =>
    this.session.can('PRODUCT') ? `/api/products/${this.product().id}/movements` : undefined,
  );
  protected margin = computed(() => {
    const { costPrice, salePrice } = this.product();
    return Math.round(((salePrice - (costPrice ?? 0)) / salePrice) * 100);
  });

  protected async move(quantity: number, reason: string): Promise<void> {
    if (!Number.isInteger(quantity) || quantity < 0) return;
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(
        this.http.post<Product>(`/api/products/${this.product().id}/stock`, { type: this.type(), quantity, reason }),
      );
      this.changed.emit(updated);
      this.movements.reload();
      this.toasts.good(`Estoque atualizado: ${updated.quantity} ${updated.quantity === 1 ? 'peça' : 'peças'}.`);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

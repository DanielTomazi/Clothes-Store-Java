import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Cart } from '../core/cart';
import { BrlPipe } from '../core/format';
import { errorMessage } from '../core/http';
import { PaymentMethod, PAYMENTS, Sale } from '../core/models';
import { Icon, IconName } from '../ui/icon';
import { MoneyInput } from '../ui/inputs';
import { Modal } from '../ui/modal';

const METHODS: { id: PaymentMethod; icon: IconName }[] = [
  { id: 'PIX', icon: 'pix' },
  { id: 'CREDIT', icon: 'card' },
  { id: 'DEBIT', icon: 'card' },
  { id: 'MONEY', icon: 'cash' },
  { id: 'MONEY_CREDIT', icon: 'split' },
];

@Component({
  selector: 'app-payment',
  imports: [BrlPipe, FormsModule, Icon, Modal, MoneyInput],
  template: `
    <app-modal heading="Pagamento" (closed)="closed.emit()">
      <p class="total num">{{ total() | brl }}</p>
      @if (discount()) {
        <p class="muted">{{ cart.subtotal() | brl }} com {{ discount()!.discount | brl }} de desconto</p>
      }

      <form class="coupon" (ngSubmit)="applyCoupon()">
        @if (discount(); as d) {
          <span class="badge good"><app-icon name="coupon" [size]="16" /> {{ d.code }} aplicado</span>
          <button type="button" class="btn quiet" (click)="discount.set(null)">Remover</button>
        } @else {
          <input
            class="input"
            name="coupon"
            aria-label="Cupom de desconto"
            placeholder="Cupom de desconto"
            autocapitalize="characters"
            autocomplete="off"
            [(ngModel)]="code"
          />
          <button class="btn" [disabled]="!code().trim()">Aplicar</button>
        }
      </form>

      <div class="methods" role="radiogroup" aria-label="Forma de pagamento">
        @for (m of methods; track m.id) {
          <label [class.on]="method() === m.id">
            <input class="sr-only" type="radio" name="method" [value]="m.id" [checked]="method() === m.id" (change)="method.set(m.id)" />
            <app-icon [name]="m.icon" [size]="22" />{{ names[m.id] }}
          </label>
        }
      </div>

      @if (method() === 'MONEY_CREDIT') {
        <label class="line">Parte em dinheiro <input class="input" name="cash" appMoney placeholder="0,00" [(ngModel)]="cash" /></label>
        @if (cashValid()) {
          <p class="line muted">No crédito <strong class="num">{{ rest() | brl }}</strong></p>
        }
      }
      @if (method() === 'MONEY') {
        <label class="line">Valor recebido <input class="input" name="received" appMoney placeholder="0,00" [(ngModel)]="received" /></label>
        <div class="chips">
          @for (value of quick(); track value) {
            <button type="button" class="chip num" (click)="received.set(value)">{{ value | brl }}</button>
          }
        </div>
        @if (received() !== null) {
          <p class="change" [class.short]="change() < 0">
            {{ change() < 0 ? 'Faltam' : 'Troco' }} <strong class="num">{{ abs(change()) | brl }}</strong>
          </p>
        }
      }
      @if (method() === 'CREDIT' || method() === 'MONEY_CREDIT') {
        <label class="line">
          Parcelas
          <select class="input" name="installments" [(ngModel)]="installments">
            @for (n of parcels; track n) {
              <option [ngValue]="n">{{ n }}x de {{ (method() === 'CREDIT' ? total() : rest()) / n | brl }}</option>
            }
          </select>
        </label>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <footer>
        <button class="btn primary big block" [disabled]="busy() || !ready() || !cart.pieces()" (click)="finish()">
          {{ busy() ? 'Registrando venda...' : 'Finalizar venda' }}
        </button>
      </footer>
    </app-modal>
  `,
  styles: `
    .total {
      font-size: 2.7rem;
      font-weight: 680;
      font-stretch: 112%;
      line-height: 1.1;
      letter-spacing: -0.03em;
    }
    .coupon {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 1rem 0 1.3rem;
    }
    .coupon .badge {
      font-size: 0.93rem;
      padding: 0.35rem 0.7rem;
    }
    .methods {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(94px, 1fr));
      gap: 0.5rem;
      margin-bottom: 1.2rem;
    }
    .methods label {
      display: grid;
      justify-items: center;
      align-content: center;
      gap: 0.4rem;
      min-height: 86px;
      padding: 0.5rem;
      border: 1.5px solid var(--line-strong);
      border-radius: 12px;
      font-weight: 600;
      line-height: 1.2;
      text-align: center;
      cursor: pointer;
      transition:
        background 0.15s,
        border-color 0.15s;
    }
    .methods label:hover {
      background: var(--hover);
    }
    .methods label.on {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary-ink);
    }
    .methods label:focus-within {
      outline: 2.5px solid var(--primary);
      outline-offset: 2px;
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.8rem;
      font-weight: 550;
    }
    .line .input {
      width: 200px;
    }
    input.input[appMoney] {
      text-align: right;
      font-size: 1.15rem;
      font-weight: 600;
    }
    .change {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 1rem;
      padding: 0.8rem 1rem;
      border-radius: 12px;
      background: var(--good-soft);
      color: var(--good);
      font-weight: 600;
    }
    .change strong {
      font-size: 1.4rem;
    }
    .short,
    .error {
      background: var(--danger-soft);
      color: var(--danger);
    }
    .error {
      margin-top: 1rem;
      padding: 0.7rem 0.9rem;
      border-radius: 10px;
    }
  `,
})
export class Payment {
  private http = inject(HttpClient);
  protected cart = inject(Cart);
  closed = output<void>();
  sold = output<Sale>();

  protected readonly methods = METHODS;
  protected readonly names = PAYMENTS;
  protected readonly parcels = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly abs = Math.abs;

  protected method = signal<PaymentMethod>('PIX');
  protected installments = signal(1);
  protected cash = signal<number | null>(null);
  protected received = signal<number | null>(null);
  protected code = signal('');
  protected discount = signal<{ code: string; discount: number } | null>(null);
  protected busy = signal(false);
  protected error = signal('');

  protected total = computed(() => cents(this.cart.subtotal() - (this.discount()?.discount ?? 0)));
  protected change = computed(() => cents((this.received() ?? 0) - this.total()));
  protected cashValid = computed(() => (this.cash() ?? 0) > 0 && this.cash()! < this.total());
  protected rest = computed(() => cents(this.total() - (this.cash() ?? 0)));
  /** Valor exato e as próximas notas que o cliente costuma entregar. */
  protected quick = computed(() => {
    const total = this.total();
    const notes = [10, 20, 50, 100].map((note) => Math.ceil(total / note) * note);
    return [...new Set([total, ...notes])].slice(0, 4);
  });
  protected ready = computed(() => {
    if (this.method() === 'MONEY') return this.received() !== null && this.change() >= 0;
    return this.method() !== 'MONEY_CREDIT' || this.cashValid();
  });

  protected async applyCoupon(): Promise<void> {
    this.error.set('');
    try {
      this.discount.set(
        await firstValueFrom(
          this.http.get<{ code: string; discount: number }>('/api/coupons/check', {
            params: { code: this.code(), subtotal: this.cart.subtotal() },
          }),
        ),
      );
      this.code.set('');
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async finish(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    const method = this.method();
    try {
      const sale = await firstValueFrom(
        this.http.post<Sale>('/api/sales', {
          items: this.cart.lines().map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          customerId: this.cart.customer()?.id,
          payment: method,
          installments: method === 'CREDIT' || method === 'MONEY_CREDIT' ? this.installments() : null,
          couponCode: this.discount()?.code,
          expectedTotal: this.total(),
          cashAmount: method === 'MONEY_CREDIT' ? this.cash() : null,
          cashReceived: method === 'MONEY' ? this.received() : null,
        }),
      );
      this.sold.emit(sale);
    } catch (error) {
      this.error.set(errorMessage(error));
      const status = (error as HttpErrorResponse).status;
      // Preço ou estoque mudou: traz os valores atuais para o vendedor conferir.
      if (status === 404 || status === 409) {
        await this.cart.refresh();
        this.discount.set(null);
      }
      this.busy.set(false);
    }
  }
}

const cents = (value: number) => Math.round(value * 100) / 100;

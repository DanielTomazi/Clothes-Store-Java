import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, filter, firstValueFrom } from 'rxjs';
import { BrlPipe, isoDate, WhenPipe } from '../core/format';
import { errorMessage, latest, params } from '../core/http';
import { Live } from '../core/live';
import { Page, PaymentMethod, PAYMENTS, Sale } from '../core/models';
import { Toasts } from '../core/toasts';
import { Icon } from '../ui/icon';
import { Modal } from '../ui/modal';
import { Pager } from '../ui/pager';
import { Receipt } from '../ui/receipt';

const SIZE = 20;

@Component({
  selector: 'app-sales',
  imports: [BrlPipe, Icon, Modal, Pager, Receipt, RouterLink, WhenPipe],
  template: `
    <div class="page">
      <div class="page-head">
        <h1>Vendas</h1>
        <div class="row">
          <a class="btn" [href]="exportUrl()" download><app-icon name="download" />Exportar CSV</a>
          <a class="btn primary" routerLink="/vender"><app-icon name="plus" />Nova venda</a>
        </div>
      </div>

      <div class="row toolbar">
        <div class="search">
          <app-icon name="search" />
          <input #q class="input" aria-label="Buscar venda" placeholder="Cliente ou número da venda" [value]="text()" (input)="set(text, q.value)" />
        </div>
        <select #pay class="input" aria-label="Pagamento" (change)="set(payment, pay.value)">
          <option value="">Todo pagamento</option>
          @for (m of methods; track m) {
            <option [value]="m">{{ names[m] }}</option>
          }
        </select>
        <select #st class="input" aria-label="Situação" (change)="set(status, st.value)">
          <option value="">Toda situação</option>
          <option value="COMPLETED">Concluídas</option>
          <option value="CANCELLED">Canceladas</option>
        </select>
      </div>
      <div class="row period">
        <div class="chips" role="group" aria-label="Período">
          @for (p of presets; track p.label) {
            <button class="chip" [attr.aria-pressed]="from() === p.from && to() === p.to" (click)="range(p.from, p.to)">{{ p.label }}</button>
          }
        </div>
        <label>De <input #f type="date" class="input" [value]="from()" [max]="to()" (change)="range(f.value, to())" /></label>
        <label>até <input #t type="date" class="input" [value]="to()" [min]="from()" (change)="range(from(), t.value)" /></label>
      </div>

      <div class="panel" [style.opacity]="resource.isLoading() && data() ? 0.6 : 1">
        @if (data(); as d) {
          @if (d.items.length) {
            <table class="table">
              <thead>
                <tr>
                  <th>Venda</th><th>Total</th><th>Data</th><th>Pagamento</th><th>Cliente</th><th>Vendedor</th><th>Situação</th>
                </tr>
              </thead>
              <tbody>
                @for (s of d.items; track s.id) {
                  <tr class="link" (click)="show(s)">
                    <td><button class="row-link num">nº {{ s.id }}</button></td>
                    <td class="main num" [class.void]="s.status === 'CANCELLED'">{{ s.total | brl }}</td>
                    <td class="num">{{ s.moment | when }}</td>
                    <td>{{ names[s.payment] }}{{ (s.installments ?? 1) > 1 ? ' ' + s.installments + 'x' : '' }}</td>
                    <td class="wide-only">{{ s.customerName ?? 'Não informado' }}</td>
                    <td class="wide-only">{{ s.sellerName }}</td>
                    <td class="wide-only">
                      <span class="badge" [class.good]="s.status === 'COMPLETED'" [class.danger]="s.status === 'CANCELLED'">
                        {{ s.status === 'COMPLETED' ? 'Concluída' : 'Cancelada' }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <div class="empty">
              <app-icon name="receipt" [size]="34" /><strong>Nenhuma venda encontrada</strong>
              Mude o período ou limpe os filtros.
            </div>
          }
        } @else if (resource.error()) {
          <div class="empty"><app-icon name="error" [size]="30" /><strong>As vendas não carregaram</strong>{{ message() }}</div>
        } @else {
          <div class="skeleton" style="height: 420px"></div>
        }
      </div>
      <app-pager [(page)]="page" [total]="data()?.total ?? 0" [size]="size" />
    </div>

    @if (sale(); as s) {
      <app-modal [heading]="'Venda nº ' + s.id" kind="side" (closed)="close()">
        <app-receipt [sale]="s" />
        @if (cancelling()) {
          <form class="cancel" (submit)="$event.preventDefault(); cancel(s, reason.value)">
            <label for="reason">Por que esta venda está sendo cancelada?</label>
            <textarea #reason id="reason" class="input" required maxlength="200"></textarea>
            <p class="muted">As peças voltam ao estoque e a venda sai dos indicadores.</p>
            <div class="row">
              <button class="btn danger" [disabled]="busy()">Cancelar venda</button>
              <button type="button" class="btn quiet" (click)="cancelling.set(false)">Manter venda</button>
            </div>
          </form>
        }
        <footer>
          @if (s.status === 'COMPLETED' && !cancelling()) {
            <button class="btn danger" (click)="cancelling.set(true)"><app-icon name="undo" />Cancelar venda</button>
          }
          <button class="btn primary" (click)="print()"><app-icon name="print" />Imprimir</button>
        </footer>
      </app-modal>
    }
  `,
  styles: `
    .period label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--muted);
    }
    .void {
      text-decoration: line-through;
      color: var(--muted);
    }
    .cancel {
      display: grid;
      gap: 0.6rem;
      margin-top: 1.4rem;
      padding-top: 1.2rem;
      border-top: 1px solid var(--line);
    }
    .cancel label {
      font-weight: 600;
    }
    @media (max-width: 640px) {
      .toolbar select {
        flex: 1 1 40% !important;
      }
      .period .chips {
        width: 100%;
      }
      .period label {
        flex: 1;
      }
      .period .input {
        min-width: 0;
      }
    }
  `,
})
export class SalesPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private toasts = inject(Toasts);
  /** ?id= abre a venda, vindo da busca ou das notificações. */
  id = input<string>();

  protected readonly names = PAYMENTS;
  protected readonly methods = Object.keys(PAYMENTS) as PaymentMethod[];
  protected readonly size = SIZE;
  protected readonly presets = (() => {
    const ago = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      return isoDate(d);
    };
    const today = ago(0);
    return [
      { label: 'Todas', from: '', to: '' },
      { label: 'Hoje', from: today, to: today },
      { label: '7 dias', from: ago(6), to: today },
      { label: 'Este mês', from: today.slice(0, 8) + '01', to: today },
    ];
  })();

  protected text = signal('');
  protected payment = signal('');
  protected status = signal('');
  protected from = signal('');
  protected to = signal('');
  protected page = signal(0);
  protected sale = signal<Sale | null>(null);
  protected cancelling = signal(false);
  protected busy = signal(false);

  private query = toSignal(toObservable(this.text).pipe(debounceTime(200)), { initialValue: '' });
  private filters = computed(() =>
    params({ q: this.query().trim(), from: this.from(), to: this.to(), payment: this.payment(), status: this.status() }),
  );
  protected resource = httpResource<Page<Sale>>(() => ({
    url: '/api/sales',
    params: { ...this.filters(), page: this.page(), pageSize: SIZE },
  }));
  protected data = latest(this.resource);
  protected message = computed(() => errorMessage(this.resource.error()));
  protected exportUrl = computed(
    () => '/api/sales/export?' + new URLSearchParams(this.filters() as Record<string, string>),
  );

  constructor() {
    effect(() => {
      const id = this.id();
      if (!id) return;
      this.http.get<Sale>(`/api/sales/${id}`).subscribe({
        next: (sale) => this.show(sale),
        error: (error) => this.toasts.danger(errorMessage(error)),
      });
    });
    inject(Live)
      .arrived.pipe(filter((a) => a.kind.startsWith('SALE_')), takeUntilDestroyed())
      .subscribe(() => this.resource.reload());
  }

  protected set(field: { set(value: string): void }, value: string): void {
    field.set(value);
    this.page.set(0);
  }
  protected range(from: string, to: string): void {
    this.from.set(from);
    this.to.set(to);
    this.page.set(0);
  }
  protected show(sale: Sale): void {
    this.cancelling.set(false);
    this.sale.set(sale);
  }
  protected close(): void {
    this.sale.set(null);
    if (this.id()) this.router.navigate([], { queryParams: {} });
  }
  protected print = () => window.print();

  protected async cancel(sale: Sale, reason: string): Promise<void> {
    if (!reason.trim()) return;
    this.busy.set(true);
    try {
      this.sale.set(await firstValueFrom(this.http.post<Sale>(`/api/sales/${sale.id}/cancel`, { reason })));
      this.cancelling.set(false);
      this.resource.reload();
      this.toasts.good(`Venda nº ${sale.id} cancelada. As peças voltaram ao estoque.`);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

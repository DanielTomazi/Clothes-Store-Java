import { HttpClient } from '@angular/common/http';
import { afterNextRender, Component, computed, effect, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { debounceTime, of } from 'rxjs';
import { brl, mask } from '../core/format';
import { Permission, Product, Sale } from '../core/models';
import { Session } from '../core/session';
import { Garment } from '../ui/garment';
import { Icon, IconName } from '../ui/icon';

interface Entry {
  group: string;
  icon: IconName;
  title: string;
  detail?: string;
  product?: Product;
  url: string;
  query?: Record<string, string | number>;
  needs?: Permission;
}
interface Results {
  products: Product[];
  customers: { id: number; name: string; cpf: string }[];
  sales: Sale[];
}

const ACTIONS: Entry[] = [
  { group: 'Ações', icon: 'bag', title: 'Nova venda', url: '/vender', needs: 'SALE' },
  { group: 'Ações', icon: 'plus', title: 'Novo produto', url: '/produtos', query: { novo: 1 }, needs: 'PRODUCT' },
  { group: 'Ações', icon: 'user-plus', title: 'Novo cliente', url: '/clientes', query: { novo: 1 }, needs: 'CUSTOMER' },
  { group: 'Ações', icon: 'alert', title: 'Repor estoque baixo', url: '/produtos', query: { estoque: 'low' }, needs: 'PRODUCT' },
  { group: 'Ir para', icon: 'home', title: 'Painel', url: '/painel', needs: 'DASHBOARD' },
  { group: 'Ir para', icon: 'receipt', title: 'Vendas', url: '/vendas', needs: 'SALE' },
  { group: 'Ir para', icon: 'shirt', title: 'Produtos', url: '/produtos' },
  { group: 'Ir para', icon: 'users', title: 'Clientes', url: '/clientes', needs: 'CUSTOMER' },
  { group: 'Ir para', icon: 'coupon', title: 'Cupons', url: '/cupons', needs: 'PRODUCT' },
  { group: 'Ir para', icon: 'team', title: 'Equipe', url: '/equipe', needs: 'EMPLOYEE' },
  { group: 'Ir para', icon: 'settings', title: 'Ajustes', url: '/ajustes' },
];

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

@Component({
  selector: 'app-command-palette',
  imports: [Garment, Icon],
  template: `
    <dialog #dialog aria-label="Buscar na loja" (close)="closed.emit()" (mousedown)="$event.target === dialog && dialog.close()">
      <div class="box">
        <label class="bar">
          <app-icon name="search" />
          <span class="sr-only">Buscar</span>
          <input
            #field
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            [attr.aria-activedescendant]="'palette-' + active()"
            placeholder="Produto, cliente, número da venda ou ação"
            autocomplete="off"
            spellcheck="false"
            [value]="text()"
            (input)="text.set(field.value)"
            (keydown)="key($event)"
          />
          <kbd>Esc</kbd>
        </label>
        <ul #list id="palette-list" role="listbox" aria-label="Resultados">
          @for (entry of entries(); track $index) {
            @if ($index === 0 || entries()[$index - 1].group !== entry.group) {
              <li class="group" role="presentation">{{ entry.group }}</li>
            }
            <li
              role="option"
              [id]="'palette-' + $index"
              [attr.aria-selected]="$index === active()"
              (pointermove)="active.set($index)"
              (click)="open(entry)"
            >
              @if (entry.product; as p) {
                <app-garment [kind]="p.category.garment" [color]="p.color.hex" />
              } @else {
                <app-icon [name]="entry.icon" />
              }
              <span class="truncate">{{ entry.title }}</span>
              <span class="muted detail num">{{ entry.detail }}</span>
            </li>
          } @empty {
            <li class="none muted">Nada encontrado para "{{ text() }}".</li>
          }
        </ul>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(620px, calc(100vw - 1.5rem));
      margin: 12vh auto auto;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      animation: drop 0.24s var(--ease);
    }
    dialog::backdrop {
      background: rgb(12 9 30 / 0.5);
    }
    .box {
      overflow: hidden;
      border-radius: 16px;
      background: var(--surface);
      border: 1px solid var(--line);
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      padding: 0 1.1rem;
      border-bottom: 1px solid var(--line);
      color: var(--muted);
    }
    input {
      flex: 1;
      min-width: 0;
      height: 58px;
      border: 0;
      outline: 0;
      background: none;
      color: var(--ink);
      font-size: 1.08rem;
    }
    kbd {
      padding: 0.1rem 0.45rem;
      border: 1px solid var(--line-strong);
      border-radius: 6px;
      font: inherit;
      font-size: 0.8rem;
    }
    ul {
      max-height: min(56vh, 460px);
      overflow-y: auto;
      padding: 0.5rem;
    }
    li[role='option'] {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-height: 46px;
      padding: 0.3rem 0.75rem;
      border-radius: 10px;
      cursor: pointer;
    }
    li[aria-selected='true'] {
      background: var(--primary-soft);
    }
    li app-icon {
      width: 30px;
      justify-content: center;
      color: var(--muted);
    }
    li app-garment {
      width: 30px;
    }
    .detail {
      margin-left: auto;
      white-space: nowrap;
      font-size: 0.9rem;
    }
    .group {
      padding: 0.7rem 0.75rem 0.3rem;
      color: var(--muted);
      font-size: 0.87rem;
      font-weight: 600;
    }
    .none {
      padding: 2rem;
      text-align: center;
    }
    @keyframes drop {
      from {
        opacity: 0;
        transform: translateY(-10px) scale(0.985);
      }
    }
  `,
})
export class CommandPalette {
  private http = inject(HttpClient);
  private router = inject(Router);
  private session = inject(Session);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private list = viewChild.required<ElementRef<HTMLElement>>('list');
  closed = output<void>();

  protected text = signal('');
  protected active = signal(0);
  private query = toSignal(toObservable(this.text).pipe(debounceTime(160)), { initialValue: '' });
  private results = rxResource({
    params: () => this.query().trim(),
    stream: ({ params }) =>
      params ? this.http.get<Results>('/api/search', { params: { q: params } }) : of(null),
  });

  protected entries = computed<Entry[]>(() => {
    const text = plain(this.text().trim());
    const actions = ACTIONS.filter(
      (a) => (!a.needs || this.session.can(a.needs)) && plain(a.title).includes(text),
    );
    const found = text && this.results.hasValue() ? this.results.value() : null;
    if (!found) return actions;
    return [
      ...actions,
      ...found.products.map((p): Entry => ({
        group: 'Produtos', icon: 'shirt', product: p, title: `${p.description}, ${p.size}`, detail: brl(p.salePrice),
        url: '/produtos', query: { id: p.id },
      })),
      ...found.customers.map((c): Entry => ({
        group: 'Clientes', icon: 'users', title: c.name, detail: mask(c.cpf, 'cpf'), url: '/clientes', query: { id: c.id },
      })),
      ...found.sales.map((s): Entry => ({
        group: 'Vendas', icon: 'receipt', title: `Venda nº ${s.id}${s.customerName ? ', ' + s.customerName : ''}`,
        detail: brl(s.total), url: '/vendas', query: { id: s.id },
      })),
    ];
  });

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
    effect(() => {
      this.entries();
      this.active.set(0);
    });
  }

  protected key(event: KeyboardEvent): void {
    const size = this.entries().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!size) return;
      this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : size - 1)) % size);
      this.list().nativeElement.querySelector(`#palette-${this.active()}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && size) {
      event.preventDefault();
      this.open(this.entries()[this.active()]);
    }
  }

  protected open(entry: Entry): void {
    this.dialog().nativeElement.close();
    this.router.navigate([entry.url], { queryParams: entry.query });
  }
}

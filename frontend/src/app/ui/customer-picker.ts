import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, model, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, of } from 'rxjs';
import { MaskPipe } from '../core/format';
import { Customer, Page } from '../core/models';
import { Icon } from './icon';

@Component({
  selector: 'app-customer-picker',
  imports: [Icon, MaskPipe],
  template: `
    @if (value(); as chosen) {
      <div class="chosen">
        <app-icon name="users" /><strong class="truncate">{{ chosen.name }}</strong>
        <button type="button" class="icon-btn" aria-label="Remover cliente" (click)="value.set(null)"><app-icon name="close" /></button>
      </div>
    } @else {
      <div class="search">
        <app-icon name="users" />
        <input
          #field
          class="input"
          aria-label="Cliente"
          placeholder="Cliente por nome ou CPF (opcional)"
          autocomplete="off"
          [value]="text()"
          (input)="text.set(field.value)"
        />
      </div>
      @if (text().trim()) {
        <ul>
          @for (c of found(); track c.id) {
            <li>
              <button type="button" (click)="pick(c)">
                <span class="truncate">{{ c.name }}</span><span class="muted num">{{ c.cpf | mask: 'cpf' }}</span>
              </button>
            </li>
          } @empty {
            <li class="muted none">{{ results.isLoading() ? 'Buscando...' : 'Nenhum cliente encontrado.' }}</li>
          }
        </ul>
      }
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .chosen {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      height: 44px;
      padding-left: 0.8rem;
      border-radius: var(--radius-s);
      background: var(--primary-soft);
      color: var(--primary-ink);
    }
    .chosen button {
      margin-left: auto;
    }
    ul {
      position: absolute;
      z-index: 5;
      inset: calc(100% + 4px) 0 auto;
      padding: 0.35rem;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: var(--surface);
      box-shadow: var(--shadow);
    }
    li button {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      width: 100%;
      padding: 0.65rem 0.7rem;
      border: 0;
      border-radius: 8px;
      background: none;
      text-align: left;
    }
    li button:hover,
    li button:focus-visible {
      background: var(--hover);
    }
    .none {
      padding: 0.7rem;
    }
  `,
})
export class CustomerPicker {
  private http = inject(HttpClient);
  value = model<{ id: number; name: string } | null>(null);
  protected text = signal('');
  private query = toSignal(toObservable(this.text).pipe(debounceTime(180)), { initialValue: '' });
  protected results = rxResource({
    params: () => this.query().trim(),
    stream: ({ params }) =>
      params ? this.http.get<Page<Customer>>('/api/customers', { params: { q: params, pageSize: 5 } }) : of(null),
  });
  protected found = computed(() => (this.results.hasValue() ? (this.results.value()?.items ?? []) : []));

  protected pick(customer: Customer): void {
    this.value.set({ id: customer.id, name: customer.name });
    this.text.set('');
  }
}

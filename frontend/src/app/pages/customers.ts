import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, firstValueFrom } from 'rxjs';
import { BrlPipe, MaskPipe, WhenPipe } from '../core/format';
import { errorMessage, latest, showFieldErrors } from '../core/http';
import { Customer, CustomerDetails, Page, TIERS } from '../core/models';
import { Session } from '../core/session';
import { Toasts } from '../core/toasts';
import { Confirm } from '../ui/confirm';
import { Field } from '../ui/field';
import { Icon } from '../ui/icon';
import { MaskInput } from '../ui/inputs';
import { Modal } from '../ui/modal';
import { Pager } from '../ui/pager';
import { Tape } from '../ui/tape';

const SIZE = 20;

@Component({
  selector: 'app-customers',
  imports: [BrlPipe, Confirm, Field, Icon, MaskInput, MaskPipe, Modal, Pager, ReactiveFormsModule, Tape, WhenPipe],
  templateUrl: './customers.html',
  styles: `
    .tier {
      background: var(--hover);
    }
    .SILVER {
      background: #dfe3ec;
      color: #333b50;
    }
    .GOLD {
      background: var(--tape);
      color: var(--tape-ink);
    }
    .DIAMOND {
      background: var(--night);
      color: #d9d3ff;
      box-shadow: inset 0 0 0 1px #5b45e0;
    }
    .card {
      display: grid;
      gap: 0.35rem;
      margin-bottom: 1.4rem;
      padding: 1.3rem 1.4rem 1.4rem;
      border-radius: 16px;
      background: var(--night);
      color: #f3f1ff;
      --tape-h: 26px;
    }
    .card .spent {
      font-size: 2rem;
      font-weight: 680;
      font-stretch: 112%;
      letter-spacing: -0.02em;
      line-height: 1.1;
    }
    .card .soft {
      color: #c4bfe3;
    }
    .card app-tape {
      margin-top: 0.8rem;
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.9rem;
      margin-bottom: 1.6rem;
    }
    dt {
      color: var(--muted);
      font-size: 0.9rem;
    }
    dd {
      overflow-wrap: anywhere;
    }
    .sales li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.65rem 0;
      border-top: 1px solid var(--line);
    }
    .sales {
      margin-top: 0.7rem;
    }
    .sales small {
      display: block;
    }
    .void {
      text-decoration: line-through;
      color: var(--muted);
    }
  `,
})
export class CustomersPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private toasts = inject(Toasts);
  protected session = inject(Session);
  id = input<string>();
  novo = input<string>();

  protected readonly tiers = TIERS;
  protected readonly size = SIZE;
  protected text = signal('');
  protected page = signal(0);
  protected selected = signal<number | null>(null);
  protected editing = signal<Customer | 'new' | null>(null);
  protected removing = signal<Customer | null>(null);
  protected busy = signal(false);

  private query = toSignal(toObservable(this.text).pipe(debounceTime(200)), { initialValue: '' });
  protected resource = httpResource<Page<Customer>>(() => ({
    url: '/api/customers',
    params: { q: this.query().trim(), page: this.page(), pageSize: SIZE },
  }));
  protected data = latest(this.resource);
  protected message = computed(() => errorMessage(this.resource.error()));
  protected details = httpResource<CustomerDetails>(() =>
    this.selected() ? `/api/customers/${this.selected()}` : undefined,
  );

  protected form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    cpf: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(11)] }),
    phone: new FormControl('', { nonNullable: true }),
    email: new FormControl('', { nonNullable: true, validators: Validators.email }),
  });

  constructor() {
    effect(() => {
      if (this.id()) this.selected.set(Number(this.id()));
    });
    effect(() => {
      if (this.novo()) this.open('new');
    });
  }

  protected search(value: string): void {
    this.text.set(value);
    this.page.set(0);
  }
  protected open(customer: Customer | 'new'): void {
    this.selected.set(null);
    this.form.reset(
      customer === 'new'
        ? {}
        : { name: customer.name, cpf: customer.cpf, phone: customer.phone ?? '', email: customer.email ?? '' },
    );
    this.editing.set(customer);
  }
  protected close(): void {
    this.selected.set(null);
    this.editing.set(null);
    if (this.id() || this.novo()) this.router.navigate([], { queryParams: {} });
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const editing = this.editing();
    const body = this.form.getRawValue();
    this.busy.set(true);
    try {
      const saved = await firstValueFrom(
        editing === 'new' || !editing
          ? this.http.post<Customer>('/api/customers', body)
          : this.http.put<Customer>(`/api/customers/${editing.id}`, body),
      );
      this.close();
      this.resource.reload();
      this.toasts.good(`${saved.name} salvo nos clientes.`);
    } catch (error) {
      showFieldErrors(this.form, error);
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(customer: Customer): Promise<void> {
    this.removing.set(null);
    try {
      await firstValueFrom(this.http.delete(`/api/customers/${customer.id}`));
      this.close();
      this.resource.reload();
      this.toasts.good(`${customer.name} removido dos clientes.`);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    }
  }
}

import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { debounceTime, firstValueFrom } from 'rxjs';
import { BrlPipe } from '../core/format';
import { errorMessage, latest, params } from '../core/http';
import { Catalog, Page, Product } from '../core/models';
import { Session } from '../core/session';
import { Toasts } from '../core/toasts';
import { Confirm } from '../ui/confirm';
import { Garment } from '../ui/garment';
import { Icon } from '../ui/icon';
import { Pager } from '../ui/pager';
import { ProductDetails } from './product-details';
import { ProductForm } from './product-form';

const SIZE = 24;

@Component({
  selector: 'app-products',
  imports: [BrlPipe, Confirm, Garment, Icon, Pager, ProductDetails, ProductForm],
  templateUrl: './products.html',
  styleUrl: './products.css',
})
export class ProductsPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private toasts = inject(Toasts);
  protected session = inject(Session);

  id = input<string>();
  novo = input<string>();
  estoque = input<string>();

  protected readonly size = SIZE;
  protected text = signal('');
  protected category = signal('');
  protected brand = signal('');
  protected color = signal('');
  protected sizeLabel = signal('');
  protected stock = signal('');
  protected sort = signal('name');
  protected page = signal(0);
  protected view = signal<'grid' | 'table'>(localStorage.getItem('unisales.products') === 'table' ? 'table' : 'grid');

  protected details = signal<Product | null>(null);
  protected form = signal<{ product: Product | null; copy: boolean } | null>(null);
  protected removing = signal<Product | null>(null);

  private query = toSignal(toObservable(this.text).pipe(debounceTime(200)), { initialValue: '' });
  private filters = computed(() =>
    params({
      q: this.query().trim(),
      category: this.category(),
      brand: this.brand(),
      color: this.color(),
      size: this.sizeLabel(),
      stock: this.stock(),
    }),
  );
  protected catalog = httpResource<Catalog>(() => '/api/catalog');
  protected resource = httpResource<Page<Product>>(() => ({
    url: '/api/products',
    params: { ...this.filters(), sort: this.sort(), page: this.page(), pageSize: SIZE },
  }));
  protected data = latest(this.resource);
  protected message = computed(() => errorMessage(this.resource.error()));
  protected filtered = computed(() => Object.keys(this.filters()).length > 0);
  protected exportUrl = computed(
    () => '/api/products/export?' + new URLSearchParams(this.filters() as Record<string, string>),
  );
  protected sizes = computed(() => {
    if (!this.catalog.hasValue()) return [];
    const { categories, sizeCharts } = this.catalog.value();
    const chosen = categories.find((c) => String(c.id) === this.category());
    return [...new Set((chosen ? [chosen.sizeChart] : sizeCharts).flatMap((chart) => chart.sizes))];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      if (!id) return;
      this.http.get<Product>(`/api/products/${id}`).subscribe({
        next: (product) => this.details.set(product),
        error: (error) => this.toasts.danger(errorMessage(error)),
      });
    });
    effect(() => {
      if (this.novo() && this.session.can('PRODUCT')) this.form.set({ product: null, copy: false });
    });
    effect(() => {
      if (this.estoque()) this.stock.set(this.estoque()!);
    });
  }

  protected set(field: { set(value: string): void }, value: string): void {
    field.set(value);
    if (field === this.category) this.sizeLabel.set('');
    this.page.set(0);
  }
  protected clear(): void {
    for (const field of [this.text, this.category, this.brand, this.color, this.sizeLabel, this.stock]) field.set('');
    this.page.set(0);
    this.forgetUrl();
  }
  protected show(view: 'grid' | 'table'): void {
    this.view.set(view);
    localStorage.setItem('unisales.products', view);
  }
  protected close(): void {
    this.details.set(null);
    this.form.set(null);
    this.forgetUrl();
  }
  protected edit(copy: boolean): void {
    this.form.set({ product: this.details(), copy });
    this.details.set(null);
  }
  protected saved(product: Product): void {
    this.close();
    this.resource.reload();
    this.details.set(product);
  }
  protected changed(product: Product): void {
    this.details.set(product);
    this.resource.reload();
  }
  protected async remove(product: Product): Promise<void> {
    this.removing.set(null);
    try {
      await firstValueFrom(this.http.delete(`/api/products/${product.id}`));
      this.close();
      this.resource.reload();
      this.toasts.good(`${product.description} saiu do catálogo.`);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    }
  }

  private forgetUrl(): void {
    if (this.id() || this.novo() || this.estoque()) this.router.navigate([], { queryParams: {} });
  }
}

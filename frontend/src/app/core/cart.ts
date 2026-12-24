import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { Product } from './models';

export interface CartLine {
  product: Product;
  quantity: number;
}

const STORAGE = 'unisales.cart';

/** Carrinho do caixa. Sobrevive à troca de página e a um recarregamento. */
@Injectable({ providedIn: 'root' })
export class Cart {
  private http = inject(HttpClient);
  readonly lines = signal<CartLine[]>(JSON.parse(sessionStorage.getItem(STORAGE) ?? '[]'));
  readonly customer = signal<{ id: number; name: string } | null>(null);
  readonly pieces = computed(() => this.lines().reduce((sum, l) => sum + l.quantity, 0));
  /** Em centavos inteiros, para a soma bater com a do servidor. */
  readonly subtotal = computed(
    () => this.lines().reduce((sum, l) => sum + Math.round(l.product.salePrice * 100) * l.quantity, 0) / 100,
  );

  constructor() {
    effect(() => sessionStorage.setItem(STORAGE, JSON.stringify(this.lines())));
  }

  quantityOf(id: number): number {
    return this.lines().find((l) => l.product.id === id)?.quantity ?? 0;
  }

  /** Devolve false quando não há mais peças em estoque. */
  add(product: Product): boolean {
    if (this.quantityOf(product.id) >= product.quantity) return false;
    this.lines.update((all) =>
      all.some((l) => l.product.id === product.id)
        ? all.map((l) => (l.product.id === product.id ? { product, quantity: l.quantity + 1 } : l))
        : [...all, { product, quantity: 1 }],
    );
    return true;
  }

  setQuantity(id: number, quantity: number): void {
    this.lines.update((all) =>
      quantity < 1
        ? all.filter((l) => l.product.id !== id)
        : all.map((l) => (l.product.id === id ? { ...l, quantity: Math.min(quantity, l.product.quantity) } : l)),
    );
  }

  /** Busca preço e estoque atuais. Tira do carrinho o que não está mais à venda. */
  async refresh(): Promise<void> {
    const fresh = await Promise.all(
      this.lines().map((line) =>
        firstValueFrom(this.http.get<Product>(`/api/products/${line.product.id}`).pipe(catchError(() => of(null)))),
      ),
    );
    this.lines.update((all) =>
      all.flatMap((line, i) => {
        const product = fresh[i];
        return product?.quantity ? [{ product, quantity: Math.min(line.quantity, product.quantity) }] : [];
      }),
    );
  }

  clear(): void {
    this.lines.set([]);
    this.customer.set(null);
  }
}

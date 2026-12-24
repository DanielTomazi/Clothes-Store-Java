import { HttpClient, httpResource } from '@angular/common/http';
import {
  Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, firstValueFrom } from 'rxjs';
import { Cart } from '../core/cart';
import { BrlPipe } from '../core/format';
import { errorMessage, params } from '../core/http';
import { Catalog, Page, Product, Sale } from '../core/models';
import { Toasts } from '../core/toasts';
import { CustomerPicker } from '../ui/customer-picker';
import { Garment } from '../ui/garment';
import { Icon } from '../ui/icon';
import { Modal } from '../ui/modal';
import { Receipt } from '../ui/receipt';
import { Payment } from './payment';

const PAGE = 24;

@Component({
  selector: 'app-checkout',
  imports: [BrlPipe, CustomerPicker, Garment, Icon, Modal, Payment, Receipt],
  host: { '(document:keydown)': 'shortcut($event)' },
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class CheckoutPage {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  protected cart = inject(Cart);

  private finder = viewChild.required<ElementRef<HTMLInputElement>>('finder');
  private basket = viewChild.required<ElementRef<HTMLElement>>('basket');
  private sentinel = viewChild.required<ElementRef<HTMLElement>>('sentinel');

  protected text = signal('');
  protected category = signal<number | null>(null);
  protected products = signal<Product[]>([]);
  protected total = signal<number | null>(null);
  protected error = signal('');
  protected open = signal(false);
  protected paying = signal(false);
  protected sale = signal<Sale | null>(null);
  protected catalog = httpResource<Catalog>(() => '/api/catalog');
  protected skeletons = Array.from({ length: 10 });

  private query = toSignal(toObservable(this.text).pipe(debounceTime(180)), { initialValue: '' });
  private page = 0;
  private request = 0;
  protected loading = signal(false);
  protected hasMore = computed(() => this.products().length < (this.total() ?? 0));

  constructor() {
    effect(() => {
      this.query();
      this.category();
      untracked(() => this.restart());
    });
    // Rolagem infinita: carrega a próxima página quando o fim da lista se aproxima.
    const destroyRef = inject(DestroyRef);
    effect((onCleanup) => {
      const observer = new IntersectionObserver(
        ([entry]) => entry.isIntersecting && this.hasMore() && !this.loading() && this.load(this.page + 1),
        { rootMargin: '400px' },
      );
      observer.observe(this.sentinel().nativeElement);
      onCleanup(() => observer.disconnect());
    });
    destroyRef.onDestroy(() => this.request++);
  }

  private restart(): void {
    this.load(0);
  }

  private async load(page: number): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(
        this.http.get<Page<Product>>('/api/products', {
          params: params({ q: this.query().trim(), category: this.category(), page, pageSize: PAGE }),
        }),
      );
      // Ignora respostas que chegaram depois de uma busca mais nova.
      if (request !== this.request) return;
      this.page = page;
      this.total.set(result.total);
      this.products.update((all) => (page ? [...all, ...result.items] : result.items));
    } catch (error) {
      if (request === this.request) this.error.set(errorMessage(error));
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  protected add(product: Product, source?: HTMLElement): void {
    if (!this.cart.add(product)) {
      this.toasts.danger(
        product.quantity
          ? `Só há ${product.quantity} de ${product.description} em estoque.`
          : `${product.description} está sem estoque.`,
      );
      return;
    }
    if (source) this.fly(source);
  }

  /** Leitor de código de barras: digita o código e envia Enter. */
  protected async enter(): Promise<void> {
    const code = this.finder().nativeElement.value.trim();
    if (/^#?\d+$/.test(code)) {
      try {
        const product = await firstValueFrom(this.http.get<Product>(`/api/products/${code.replace('#', '')}`));
        this.add(product);
        this.text.set('');
      } catch (error) {
        this.toasts.danger(errorMessage(error));
      }
    } else if (this.products().length === 1) {
      this.add(this.products()[0]);
      this.text.set('');
    }
  }

  protected clear(): void {
    const lines = this.cart.lines();
    this.cart.clear();
    this.open.set(false);
    if (lines.length) this.toasts.info('Carrinho esvaziado.');
  }

  protected sold(sale: Sale): void {
    this.paying.set(false);
    this.open.set(false);
    this.cart.clear();
    this.sale.set(sale);
    this.restart();
  }

  protected finishReceipt(): void {
    this.sale.set(null);
    this.finder().nativeElement.focus();
  }

  protected print = () => window.print();

  protected shortcut(event: KeyboardEvent): void {
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'F2') {
      event.preventDefault();
      this.finder().nativeElement.select();
    } else if (event.key === 'F4' && this.cart.pieces()) {
      event.preventDefault();
      this.paying.set(true);
    }
  }

  /** A peça voa do catálogo até o carrinho. */
  private fly(source: HTMLElement): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const picture = source.querySelector('app-garment')!;
    const from = picture.getBoundingClientRect();
    const to = this.basket().nativeElement.getBoundingClientRect();
    const ghost = picture.cloneNode(true) as HTMLElement;
    Object.assign(ghost.style, {
      position: 'fixed',
      left: `${from.left}px`,
      top: `${from.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
      margin: '0',
      zIndex: '60',
      pointerEvents: 'none',
    });
    document.body.append(ghost);
    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + Math.min(to.height / 2, 30) - from.top - from.height / 2;
    ghost.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 70}px) scale(0.7) rotate(8deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.15)`, opacity: 0.3 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.45, 0, 0.35, 1)' },
    ).onfinish = () => ghost.remove();
  }
}

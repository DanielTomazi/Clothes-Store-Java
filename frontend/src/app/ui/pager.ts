import { Component, computed, input, model } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-pager',
  imports: [Icon],
  template: `
    @if (pages() > 1) {
      <nav aria-label="Páginas">
        <span class="muted num">{{ first() }} a {{ last() }} de {{ total() }}</span>
        <button class="icon-btn" aria-label="Página anterior" [disabled]="page() === 0" (click)="page.set(page() - 1)">
          <app-icon name="left" />
        </button>
        <button
          class="icon-btn"
          aria-label="Próxima página"
          [disabled]="page() >= pages() - 1"
          (click)="page.set(page() + 1)"
        >
          <app-icon name="right" />
        </button>
      </nav>
    }
  `,
  styles: `
    nav {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.25rem;
    }
    span {
      margin-right: 0.6rem;
    }
  `,
})
export class Pager {
  page = model.required<number>();
  total = input.required<number>();
  size = input.required<number>();
  protected pages = computed(() => Math.ceil(this.total() / this.size()));
  protected first = computed(() => this.page() * this.size() + 1);
  protected last = computed(() => Math.min(this.total(), (this.page() + 1) * this.size()));
}

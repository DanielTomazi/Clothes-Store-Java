import { Component, computed, input } from '@angular/core';
import { BrlPipe } from '../core/format';
import { Slice } from '../core/models';

/** Barras horizontais com nome e valor escritos, sem depender de cor para identificar. */
@Component({
  selector: 'app-bar-list',
  imports: [BrlPipe],
  template: `
    <ul>
      @for (row of rows(); track row.name) {
        <li [title]="row.name + ': ' + row.count + ' ' + unit()">
          <span class="truncate">{{ row.name }}</span>
          <span class="num value">{{ row.revenue | brl }}</span>
          @if (!row.rest) {
            <span class="bar"><i [style.width.%]="(row.revenue / max()) * 100"></i></span>
          }
        </li>
      } @empty {
        <li class="muted">Sem vendas no período.</li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      gap: 0.8rem;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.3rem 1rem;
    }
    .value {
      font-weight: 600;
    }
    .bar {
      grid-column: 1 / -1;
      height: 8px;
      border-radius: 0 4px 4px 0;
      background: var(--primary-soft);
    }
    i {
      display: block;
      height: 100%;
      min-width: 3px;
      border-radius: 0 4px 4px 0;
      background: var(--primary);
      transition: width 0.7s var(--ease);
      animation: grow 0.8s var(--ease);
    }
    @keyframes grow {
      from {
        width: 0;
      }
    }
  `,
})
export class BarList {
  data = input.required<Slice[]>();
  unit = input('vendas');
  limit = input(6);

  /** O que passa do limite vira uma linha só, sem barra, para não competir com as categorias reais. */
  protected rows = computed<(Slice & { rest?: boolean })[]>(() => {
    const all = this.data();
    if (all.length <= this.limit()) return all;
    const rest = all.slice(this.limit() - 1);
    return [
      ...all.slice(0, this.limit() - 1),
      {
        rest: true,
        name: `Outras (${rest.length})`,
        revenue: rest.reduce((sum, r) => sum + r.revenue, 0),
        count: rest.reduce((sum, r) => sum + r.count, 0),
      },
    ];
  });
  protected max = computed(() => Math.max(1, ...this.data().map((r) => r.revenue)));
}

import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { BrlPipe, parseDate, short } from '../core/format';
import { Day } from '../core/models';

const TOP = 14;
const BOTTOM = 26;
const LEFT = 44;
const RIGHT = 10;
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const long = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });

/** Faturamento diário comparado ao período anterior, com leitura por mouse, toque ou setas. */
@Component({
  selector: 'app-area-chart',
  imports: [BrlPipe],
  template: `
    <div
      class="plot"
      tabindex="0"
      role="img"
      [attr.aria-label]="summary()"
      (pointermove)="point($event)"
      (pointerdown)="point($event)"
      (pointerleave)="active.set(null)"
      (blur)="active.set(null)"
      (keydown.arrowRight)="step(1, $event)"
      (keydown.arrowLeft)="step(-1, $event)"
    >
      <svg [attr.width]="width()" [attr.height]="height()">
        @for (tick of ticks(); track tick) {
          <line class="grid" [attr.x1]="left" [attr.x2]="width() - right" [attr.y1]="y(tick)" [attr.y2]="y(tick)" />
          <text class="axis" [attr.x]="left - 8" [attr.y]="y(tick) + 4" text-anchor="end">{{ short(tick) }}</text>
        }
        @for (label of labels(); track label.x) {
          <text class="axis" [attr.x]="label.x" [attr.y]="height() - 6" [attr.text-anchor]="label.anchor">{{ label.text }}</text>
        }
        <path class="area" [attr.d]="area()" />
        <path class="before" [attr.d]="line('previous')" />
        <path class="now" [attr.d]="line('revenue')" pathLength="1" />
        @if (active() !== null) {
          <line class="cross" [attr.x1]="x(active()!)" [attr.x2]="x(active()!)" [attr.y1]="top" [attr.y2]="height() - bottom" />
          <circle class="dot-before" [attr.cx]="x(active()!)" [attr.cy]="y(data()[active()!].previous)" r="4.5" />
          <circle class="dot" [attr.cx]="x(active()!)" [attr.cy]="y(data()[active()!].revenue)" r="5" />
        }
      </svg>
      @if (active() !== null) {
        @let day = data()[active()!];
        <div class="tip" [style.left.px]="tipLeft()">
          <strong>{{ day.revenue | brl }}</strong>
          <span><i class="key now-key"></i>{{ name(day.date) }}, {{ day.sales }} {{ day.sales === 1 ? 'venda' : 'vendas' }}</span>
          <span><i class="key before-key"></i>{{ name(day.previousDate) }}: {{ day.previous | brl }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .plot {
      position: relative;
      touch-action: pan-y;
      border-radius: 8px;
    }
    svg {
      display: block;
    }
    .grid {
      stroke: var(--line);
    }
    .axis {
      fill: var(--muted);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    .area {
      fill: var(--primary);
      opacity: 0.1;
    }
    .now,
    .before {
      fill: none;
      stroke-width: 2;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .now {
      stroke: var(--primary);
      stroke-dasharray: 1;
      animation: draw 1.1s var(--ease);
    }
    .before {
      stroke: var(--line-strong);
    }
    .cross {
      stroke: var(--muted);
    }
    .dot,
    .dot-before {
      stroke: var(--surface);
      stroke-width: 2;
      fill: var(--primary);
    }
    .dot-before {
      fill: var(--muted);
    }
    .tip {
      position: absolute;
      top: 0;
      width: 196px;
      display: grid;
      gap: 0.15rem;
      padding: 0.6rem 0.75rem;
      border-radius: 10px;
      background: var(--night);
      color: #d6d2ee;
      font-size: 0.85rem;
      pointer-events: none;
    }
    .tip strong {
      color: #fff;
      font-size: 1.02rem;
    }
    .key {
      display: inline-block;
      width: 10px;
      height: 3px;
      margin-right: 6px;
      vertical-align: middle;
      border-radius: 2px;
      background: #9586f8;
    }
    .before-key {
      background: #918dab;
    }
    @keyframes draw {
      from {
        stroke-dashoffset: 1;
      }
    }
  `,
})
export class AreaChart {
  data = input.required<Day[]>();
  height = input(250);
  protected width = signal(600);
  protected active = signal<number | null>(null);
  protected readonly short = short;
  protected readonly left = LEFT;
  protected readonly right = RIGHT;
  protected readonly top = TOP;
  protected readonly bottom = BOTTOM;
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected ticks = computed(() => {
    const max = Math.max(1, ...this.data().flatMap((d) => [d.revenue, d.previous]));
    const rough = max / 4;
    const unit = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= rough)!;
    return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
  });
  protected labels = computed(() => {
    const count = Math.min(this.data().length, Math.max(2, Math.floor(this.width() / 95)));
    const last = this.data().length - 1;
    return Array.from({ length: count }, (_, i) => {
      const index = Math.round((i * last) / (count - 1));
      return {
        x: this.x(index),
        text: dayMonth.format(parseDate(this.data()[index].date)),
        anchor: i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle',
      };
    });
  });
  protected area = computed(() => {
    const base = this.y(0);
    return `${this.line('revenue')} L${this.x(this.data().length - 1)} ${base} L${this.x(0)} ${base}Z`;
  });
  protected tipLeft = computed(() => {
    const x = this.x(this.active() ?? 0);
    return x > this.width() / 2 ? Math.max(0, x - 210) : x + 14;
  });
  protected summary = computed(() => {
    const best = this.data().reduce((a, b) => (b.revenue > a.revenue ? b : a));
    return `Faturamento por dia. Melhor dia: ${this.name(best.date)}. Use as setas para percorrer os dias.`;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => this.width.set(Math.round(entry.contentRect.width)));
      observer.observe(this.host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected x(index: number): number {
    return LEFT + (index / Math.max(1, this.data().length - 1)) * (this.width() - LEFT - RIGHT);
  }
  protected y(value: number): number {
    return TOP + (1 - value / this.ticks().at(-1)!) * (this.height() - TOP - BOTTOM);
  }
  protected line(key: 'revenue' | 'previous'): string {
    return this.data()
      .map((d, i) => `${i ? 'L' : 'M'}${this.x(i).toFixed(1)} ${this.y(d[key]).toFixed(1)}`)
      .join(' ');
  }
  protected name = (iso: string) => long.format(parseDate(iso));

  protected point(event: PointerEvent): void {
    const box = this.host.getBoundingClientRect();
    const ratio = (event.clientX - box.left - LEFT) / (this.width() - LEFT - RIGHT);
    this.active.set(Math.round(Math.max(0, Math.min(1, ratio)) * (this.data().length - 1)));
  }
  protected step(by: number, event: Event): void {
    event.preventDefault();
    const last = this.data().length - 1;
    this.active.update((i) => (i === null ? last : Math.max(0, Math.min(last, i + by))));
  }
}

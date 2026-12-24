import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { debounceTime, filter } from 'rxjs';
import { AreaChart } from '../charts/area-chart';
import { BarList } from '../charts/bar-list';
import { Heatmap } from '../charts/heatmap';
import { brl, BrlPipe, WhenPipe } from '../core/format';
import { errorMessage, latest } from '../core/http';
import { Live } from '../core/live';
import { Dashboard, Kpi } from '../core/models';
import { Session } from '../core/session';
import { CountUp } from '../ui/count-up';
import { Garment } from '../ui/garment';
import { Icon } from '../ui/icon';
import { Tape } from '../ui/tape';

const WIDGETS = {
  revenue: { title: 'Faturamento', span: 8 },
  metrics: { title: 'Resultado', span: 4 },
  top: { title: 'Mais vendidos', span: 4 },
  categories: { title: 'Vendas por categoria', span: 4 },
  payments: { title: 'Formas de pagamento', span: 4 },
  heatmap: { title: 'Horários de movimento', span: 8 },
  sellers: { title: 'Vendas por pessoa', span: 4 },
  stock: { title: 'Precisa de reposição', span: 12 },
} as const;
type WidgetId = keyof typeof WIDGETS;
interface Placed {
  id: WidgetId;
  hidden: boolean;
}

const STORAGE = 'unisales.dashboard';
const DEFAULT: Placed[] = (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({ id, hidden: false }));

@Component({
  selector: 'app-dashboard',
  imports: [
    AreaChart, BarList, BrlPipe, CdkDrag, CdkDragHandle, CdkDropList, CountUp, Garment, Heatmap, Icon, RouterLink,
    Tape, WhenPipe,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardPage {
  protected session = inject(Session);
  protected readonly widgets = WIDGETS;
  protected readonly brl = brl;
  protected readonly whole = (n: number) => Math.round(n).toLocaleString('pt-BR');
  protected readonly periods = [
    { days: 7, label: '7 dias' },
    { days: 30, label: '30 dias' },
    { days: 90, label: '90 dias' },
  ];

  protected days = signal(30);
  protected private = signal(localStorage.getItem('unisales.private') === '1');
  protected editing = signal(false);
  protected asTable = signal(false);
  protected layout = signal<Placed[]>(this.restore());
  protected visible = computed(() => this.layout().filter((w) => this.editing() || !w.hidden));

  protected resource = httpResource<Dashboard>(() => `/api/dashboard?days=${this.days()}`);
  protected data = latest(this.resource);
  protected error = computed(() => (this.resource.error() ? errorMessage(this.resource.error()) : ''));
  protected month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date());
  protected greeting = (() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  })();
  protected firstName = computed(() => this.session.user()?.name.split(' ')[0]);

  constructor() {
    // Uma venda em qualquer caixa atualiza os números sem recarregar a página.
    inject(Live)
      .arrived.pipe(
        filter((a) => a.kind !== 'CUSTOMER_CREATED'),
        debounceTime(400),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.resource.reload());
  }

  protected change(kpi: Kpi): number | null {
    return kpi.previous ? Math.round(((kpi.current - kpi.previous) / kpi.previous) * 100) : null;
  }

  protected togglePrivate(): void {
    this.private.update((v) => !v);
    localStorage.setItem('unisales.private', this.private() ? '1' : '0');
  }

  protected drop(event: CdkDragDrop<unknown>): void {
    this.move(event.previousIndex, event.currentIndex);
  }
  /** Alternativa ao arrastar, para teclado e toque. */
  protected move(from: number, to: number): void {
    this.layout.update((all) => {
      const next = [...all];
      moveItemInArray(next, from, to);
      return next;
    });
    this.save();
  }
  protected toggle(id: WidgetId): void {
    this.layout.update((all) => all.map((w) => (w.id === id ? { ...w, hidden: !w.hidden } : w)));
    this.save();
  }
  protected reset(): void {
    this.layout.set(DEFAULT);
    this.save();
  }

  private save(): void {
    localStorage.setItem(STORAGE, JSON.stringify(this.layout()));
  }
  private restore(): Placed[] {
    try {
      const saved: Placed[] = JSON.parse(localStorage.getItem(STORAGE) ?? '[]');
      const known = saved.filter((w) => w.id in WIDGETS);
      return [...known, ...DEFAULT.filter((d) => !known.some((w) => w.id === d.id))];
    } catch {
      return DEFAULT;
    }
  }
}

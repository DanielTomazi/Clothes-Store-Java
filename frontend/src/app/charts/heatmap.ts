import { Component, computed, input, signal } from '@angular/core';
import { BrlPipe } from '../core/format';
import { HeatCell } from '../core/models';

const DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/** Movimento da loja por dia da semana e hora. */
@Component({
  selector: 'app-heatmap',
  imports: [BrlPipe],
  template: `
    <div class="scroll">
      <table (pointerleave)="active.set(null)">
        <thead>
          <tr>
            <td></td>
            @for (hour of hours(); track hour) {
              <th scope="col">{{ hour }}h</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (day of days; track day; let d = $index) {
            <tr>
              <th scope="row">{{ day }}</th>
              @for (hour of hours(); track hour) {
                @let cell = find(d + 1, hour);
                <td
                  [style.background]="cell ? 'rgb(var(--heat) / ' + (0.12 + (cell.sales / max()) * 0.88) + ')' : 'var(--hover)'"
                  [class.on]="active() === cell && !!cell"
                  (pointerenter)="active.set(cell ?? null)"
                >
                  <span class="sr-only">{{ cell?.sales ?? 0 }} vendas</span>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="muted" aria-hidden="true">
      @if (active(); as cell) {
        {{ days[cell.weekday - 1] }}, {{ cell.hour }}h: <b>{{ cell.sales }} {{ cell.sales === 1 ? 'venda' : 'vendas' }}</b>, {{ cell.revenue | brl }}
      } @else {
        <span class="scale">Menos <i></i><i></i><i></i><i></i> Mais vendas</span>
      }
    </p>
  `,
  styles: `
    .scroll {
      position: relative;
      overflow-x: auto;
    }
    table {
      width: 100%;
      min-width: 420px;
      border-collapse: separate;
      border-spacing: 3px;
      table-layout: fixed;
    }
    th,
    thead td {
      font-size: 0.82rem;
      font-weight: 500;
      color: var(--muted);
    }
    th[scope='row'],
    thead td {
      width: 38px;
      text-align: left;
    }
    tbody td {
      height: 27px;
      border-radius: 5px;
      transition: transform 0.12s;
    }
    tbody td.on {
      outline: 2px solid var(--ink);
    }
    p {
      margin-top: 0.7rem;
      min-height: 1.5rem;
      font-size: 0.9rem;
    }
    b {
      color: var(--ink);
    }
    .scale {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    i {
      width: 16px;
      height: 10px;
      border-radius: 3px;
      background: rgb(var(--heat) / 0.15);
    }
    i:nth-of-type(2) {
      background: rgb(var(--heat) / 0.4);
    }
    i:nth-of-type(3) {
      background: rgb(var(--heat) / 0.7);
    }
    i:nth-of-type(4) {
      background: rgb(var(--heat));
      margin-right: 4px;
    }
    i:first-of-type {
      margin-left: 4px;
    }
  `,
})
export class Heatmap {
  data = input.required<HeatCell[]>();
  protected days = DAYS;
  protected active = signal<HeatCell | null>(null);
  protected max = computed(() => Math.max(1, ...this.data().map((c) => c.sales)));
  protected hours = computed(() => {
    const all = this.data().map((c) => c.hour);
    const from = Math.min(9, ...all);
    const to = Math.max(20, ...all);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
  private index = computed(() => new Map(this.data().map((c) => [c.weekday * 100 + c.hour, c])));
  protected find = (weekday: number, hour: number) => this.index().get(weekday * 100 + hour);
}

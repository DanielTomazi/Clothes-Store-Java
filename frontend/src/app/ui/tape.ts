import { Component, computed, input } from '@angular/core';

/** Fita métrica que desenrola até a porcentagem alcançada. */
@Component({
  selector: 'app-tape',
  template: `
    <div class="track" role="progressbar" [attr.aria-label]="label()" [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100">
      <div class="tape" [style.width.%]="width()">
        <div class="ticks"></div>
        <span class="end"></span>
      </div>
    </div>
  `,
  styles: `
    .track {
      height: var(--tape-h, 34px);
      border-radius: 4px;
      background: color-mix(in srgb, var(--tape) 16%, transparent);
      container-type: inline-size;
      overflow: hidden;
    }
    .tape {
      position: relative;
      height: 100%;
      min-width: 14px;
      overflow: hidden;
      border-radius: 3px 0 0 3px;
      background: var(--tape);
      transition: width 1s var(--ease);
      animation: unroll 1.1s var(--ease);
    }
    /* Marcas presas ao tamanho do trilho: 100 divisões, com destaque a cada 10. */
    .ticks {
      position: absolute;
      inset: 0 auto 0 0;
      width: 100cqw;
      background:
        repeating-linear-gradient(90deg, transparent 0 calc(10cqw - 2px), var(--tape-ink) calc(10cqw - 2px) 10cqw) 0 0 / 100%
          62% no-repeat,
        repeating-linear-gradient(90deg, transparent 0 calc(2cqw - 1px), rgb(42 34 5 / 0.6) calc(2cqw - 1px) 2cqw) 0 0 / 100%
          32% no-repeat;
    }
    .end {
      position: absolute;
      inset: 0 0 0 auto;
      width: 9px;
      background: linear-gradient(90deg, #8f8ca6, #dcdae8 45%, #a5a2ba);
    }
    @keyframes unroll {
      from {
        width: 0;
      }
    }
  `,
})
export class Tape {
  value = input.required<number>();
  max = input.required<number>();
  label = input.required<string>();
  protected percent = computed(() => Math.round((this.value() / this.max()) * 100));
  protected width = computed(() => Math.min(100, Math.max(0, (this.value() / this.max()) * 100)));
}

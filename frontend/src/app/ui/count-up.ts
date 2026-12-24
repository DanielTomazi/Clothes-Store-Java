import { Component, effect, input, signal, untracked } from '@angular/core';

/** Número que corre até o novo valor. */
@Component({
  selector: 'app-count-up',
  template: `<span aria-hidden="true">{{ format()(shown()) }}</span><span class="sr-only">{{ format()(value()) }}</span>`,
})
export class CountUp {
  value = input.required<number>();
  format = input.required<(value: number) => string>();
  protected shown = signal(0);

  constructor() {
    effect((onCleanup) => {
      const to = this.value();
      const from = untracked(this.shown);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.shown.set(to);
        return;
      }
      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 700);
        this.shown.set(t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 4));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }
}

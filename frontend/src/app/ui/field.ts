import { Component, effect, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';

const MESSAGES: Record<string, string> = {
  required: 'Preencha este campo',
  email: 'E-mail inválido',
  min: 'Valor abaixo do mínimo',
  max: 'Valor acima do máximo',
  minlength: 'Texto muito curto',
  pattern: 'Formato inválido',
};

@Component({
  selector: 'app-field',
  template: `
    <label>
      <span class="name">{{ label() }}</span>
      <ng-content />
    </label>
    @if (error(); as message) {
      <p class="error" role="alert">{{ message }}</p>
    } @else if (hint()) {
      <p class="hint">{{ hint() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    label {
      display: grid;
      gap: 0.35rem;
    }
    .name {
      font-weight: 550;
      font-size: 0.93rem;
    }
    p {
      margin-top: 0.3rem;
      font-size: 0.87rem;
    }
    .hint {
      color: var(--muted);
    }
    .error {
      color: var(--danger);
    }
  `,
})
export class Field {
  label = input.required<string>();
  control = input<AbstractControl>();
  hint = input('');
  protected error = signal('');

  constructor() {
    effect((onCleanup) => {
      const control = this.control();
      if (!control) return;
      const read = () => {
        const [key, value] = Object.entries(control.errors ?? {})[0] ?? [];
        this.error.set(!key || !control.touched ? '' : key === 'server' ? value : (MESSAGES[key] ?? 'Valor inválido'));
      };
      read();
      const subscription = control.events.subscribe(read);
      onCleanup(() => subscription.unsubscribe());
    });
  }
}

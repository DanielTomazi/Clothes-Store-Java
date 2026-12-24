import { Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage, showFieldErrors } from '../core/http';
import { Session } from '../core/session';
import { Field } from './field';

@Component({
  selector: 'app-password-form',
  imports: [ReactiveFormsModule, Field],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <app-field label="Senha atual" [control]="form.controls.current" [hint]="currentHint()">
        <input class="input" type="password" autocomplete="current-password" formControlName="current" />
      </app-field>
      <app-field label="Nova senha" [control]="form.controls.next" hint="Use pelo menos 8 caracteres">
        <input class="input" type="password" autocomplete="new-password" formControlName="next" />
      </app-field>
      <app-field label="Repita a nova senha" [control]="form.controls.again">
        <input class="input" type="password" autocomplete="new-password" formControlName="again" />
      </app-field>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      <button class="btn primary" [disabled]="busy()">{{ busy() ? 'Salvando...' : 'Trocar senha' }}</button>
    </form>
  `,
  styles: `
    form {
      display: grid;
      gap: 1rem;
    }
    .error {
      color: var(--danger);
    }
  `,
})
export class PasswordForm {
  private session = inject(Session);
  currentHint = input('');
  done = output<void>();
  protected busy = signal(false);
  protected error = signal('');

  protected form = new FormGroup({
    current: new FormControl('', { nonNullable: true, validators: Validators.required }),
    next: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    again: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { current, next, again } = this.form.getRawValue();
    if (next !== again) {
      this.form.controls.again.setErrors({ server: 'As senhas não conferem' });
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.changePassword(current, next);
      this.form.reset();
      this.done.emit();
    } catch (error) {
      showFieldErrors(this.form, error);
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

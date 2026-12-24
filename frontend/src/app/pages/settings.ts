import { HttpClient, httpResource } from '@angular/common/http';
import { Component, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { errorMessage, showFieldErrors } from '../core/http';
import { Session } from '../core/session';
import { Theme } from '../core/theme';
import { Toasts } from '../core/toasts';
import { Field } from '../ui/field';
import { Icon } from '../ui/icon';
import { MoneyInput } from '../ui/inputs';
import { PasswordForm } from '../ui/password-form';
import { CatalogEditor } from './catalog-editor';

@Component({
  selector: 'app-settings',
  imports: [CatalogEditor, Field, Icon, MoneyInput, PasswordForm, ReactiveFormsModule],
  template: `
    <div class="page">
      <h1>Ajustes</h1>
      @if (session.can('DASHBOARD')) {
        <section>
          <div><h2>Loja</h2><p class="muted">O nome aparece no menu e nos recibos. A meta alimenta a fita métrica do painel.</p></div>
          <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()">
            <app-field class="half" label="Nome da loja" [control]="form.controls.storeName"><input class="input" formControlName="storeName" maxlength="60" /></app-field>
            <app-field class="half" label="Meta mensal (R$)" [control]="form.controls.monthlyGoal"><input class="input" appMoney formControlName="monthlyGoal" /></app-field>
            <div><button class="btn primary" [disabled]="busy()">Salvar loja</button></div>
          </form>
        </section>
      }
      @if (session.can('PRODUCT')) {
        <section>
          <div><h2>Listas do catálogo</h2><p class="muted">Opções usadas no cadastro de produtos. A silhueta define o desenho da peça.</p></div>
          <app-catalog-editor class="panel" />
        </section>
      }
      <section>
        <div><h2>Aparência</h2><p class="muted">Vale só para este navegador.</p></div>
        <div class="panel">
          <button class="btn" (click)="theme.toggle($event)">
            <app-icon [name]="theme.mode() === 'dark' ? 'sun' : 'moon'" />{{ theme.mode() === 'dark' ? 'Usar tema claro' : 'Usar tema escuro' }}
          </button>
        </div>
      </section>
      <section>
        <div><h2>Sua senha</h2><p class="muted">Você entra como {{ session.user()?.username }}.</p></div>
        <app-password-form class="panel" (done)="toasts.good('Senha trocada.')" />
      </section>
    </div>
  `,
  styles: `
    .page {
      max-width: 1120px;
      margin-inline: 0;
    }
    section {
      display: grid;
      grid-template-columns: 250px minmax(0, 1fr);
      gap: 1rem 2.5rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--line);
    }
    section p {
      margin-top: 0.35rem;
    }
    .panel {
      display: block;
      padding: 1.3rem 1.4rem;
    }
    form.panel {
      display: grid;
    }
    app-password-form {
      max-width: 460px;
    }
    @media (max-width: 900px) {
      section {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class SettingsPage {
  private http = inject(HttpClient);
  protected session = inject(Session);
  protected theme = inject(Theme);
  protected toasts = inject(Toasts);
  protected busy = signal(false);

  protected form = new FormGroup({
    storeName: new FormControl('', { nonNullable: true, validators: Validators.required }),
    monthlyGoal: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
  });
  private settings = httpResource<{ storeName: string; monthlyGoal: number | null }>(() => '/api/settings');

  constructor() {
    effect(() => {
      if (!this.settings.hasValue()) return;
      this.form.reset(this.settings.value());
    });
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.http.put('/api/settings', this.form.getRawValue()));
      this.session.storeName.set(this.form.getRawValue().storeName);
      this.toasts.good('Dados da loja salvos.');
    } catch (error) {
      showFieldErrors(this.form, error);
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

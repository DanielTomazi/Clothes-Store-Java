import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../core/http';
import { Session } from '../core/session';
import { Cloth } from '../ui/cloth';
import { Field } from '../ui/field';
import { Icon } from '../ui/icon';
import { Logo } from '../ui/logo';
import { PasswordForm } from '../ui/password-form';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Cloth, Field, Icon, Logo, PasswordForm],
  template: `
    <app-cloth />
    <main>
      <div class="brand"><app-logo /> UniSales</div>
      @if (session.user()?.mustChangePassword) {
        <h1>Crie sua senha</h1>
        <p class="muted">Este é seu primeiro acesso, {{ session.user()!.name }}. Troque a senha inicial para continuar.</p>
        <app-password-form currentHint="No primeiro acesso, é o seu CPF, só números" (done)="enter()" />
      } @else {
        <h1>Entre na sua loja</h1>
        <p class="muted">Vendas, estoque e clientes em um só lugar.</p>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <app-field label="Usuário ou e-mail" [control]="form.controls.username">
            <input class="input" formControlName="username" autocomplete="username" autocapitalize="none" spellcheck="false" />
          </app-field>
          <app-field label="Senha" [control]="form.controls.password">
            <span class="password">
              <input
                class="input"
                formControlName="password"
                autocomplete="current-password"
                [type]="visible() ? 'text' : 'password'"
              />
              <button
                type="button"
                class="icon-btn"
                [attr.aria-label]="visible() ? 'Esconder senha' : 'Mostrar senha'"
                (click)="visible.set(!visible())"
              >
                <app-icon [name]="visible() ? 'eye-off' : 'eye'" />
              </button>
            </span>
          </app-field>
          @if (error()) {
            <p class="error" role="alert"><app-icon name="error" /> {{ error() }}</p>
          }
          <button class="btn primary big" [disabled]="busy()">{{ busy() ? 'Entrando...' : 'Entrar' }}</button>
        </form>
      }
    </main>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(400px, 1fr);
      min-height: 100dvh;
      background: var(--surface);
    }
    app-cloth {
      height: 100dvh;
      position: sticky;
      top: 0;
    }
    main {
      align-self: center;
      width: min(400px, 100% - 3rem);
      margin: 2.5rem auto;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      margin-bottom: 3rem;
      font-weight: 700;
      font-stretch: 115%;
      font-size: 1.15rem;
    }
    h1 {
      font-size: 2.3rem;
    }
    main > p {
      margin: 0.6rem 0 2rem;
    }
    form {
      display: grid;
      gap: 1.1rem;
    }
    .password {
      position: relative;
      display: block;
    }
    .password .input {
      padding-right: 3rem;
    }
    .password button {
      position: absolute;
      right: 1px;
      top: 1px;
    }
    .error {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.7rem 0.8rem;
      border-radius: var(--radius-s);
      background: var(--danger-soft);
      color: var(--danger);
    }
    @media (max-width: 860px) {
      :host {
        grid-template-columns: 1fr;
        grid-template-rows: 32dvh 1fr;
      }
      app-cloth {
        position: static;
        height: auto;
      }
      main {
        align-self: start;
        margin-block: 1.75rem;
      }
      .brand {
        margin-bottom: 1.5rem;
      }
      h1 {
        font-size: 1.8rem;
      }
      main > p {
        margin-bottom: 1.4rem;
      }
    }
  `,
})
export class LoginPage {
  protected session = inject(Session);
  private router = inject(Router);
  protected visible = signal(false);
  protected busy = signal(false);
  protected error = signal('');

  protected form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { username, password } = this.form.getRawValue();
      await this.session.login(username, password);
      if (!this.session.user()!.mustChangePassword) this.enter();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected enter(): void {
    this.router.navigateByUrl(this.session.home());
  }
}

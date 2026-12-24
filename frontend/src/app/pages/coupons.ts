import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { brl, BrlPipe, isoDate, WhenPipe } from '../core/format';
import { errorMessage, latest, showFieldErrors } from '../core/http';
import { Coupon } from '../core/models';
import { Toasts } from '../core/toasts';
import { Confirm } from '../ui/confirm';
import { Field } from '../ui/field';
import { Icon } from '../ui/icon';
import { MoneyInput } from '../ui/inputs';
import { Modal } from '../ui/modal';

@Component({
  selector: 'app-coupons',
  imports: [BrlPipe, Confirm, Field, Icon, Modal, MoneyInput, ReactiveFormsModule, WhenPipe],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Cupons</h1>
          <p>O vendedor digita o código na hora do pagamento.</p>
        </div>
        <button class="btn primary" (click)="open('new')"><app-icon name="plus" />Novo cupom</button>
      </div>
      @if (list(); as all) {
        <ul class="tickets">
          @for (c of all; track c.id) {
            @let state = stateOf(c);
            <li [class.off]="state !== 'Ativo'">
              <button (click)="open(c)">
                <span class="value num">{{ c.type === 'PERCENT' ? c.value + '%' : (c.value | brl) }}</span>
                <span class="info">
                  <strong>{{ c.code }}</strong>
                  <span class="muted">{{ c.minTotal ? 'A partir de ' + brl(c.minTotal) : 'Sem valor mínimo' }}</span>
                  <span class="muted num">{{ c.validUntil ? 'Até ' + (c.validUntil | when: 'date') : 'Sem validade' }}</span>
                  <span class="row">
                    <span class="badge" [class.good]="state === 'Ativo'">{{ state }}</span>
                    <span class="muted num">{{ c.uses }}{{ c.maxUses ? ' de ' + c.maxUses : '' }} {{ c.uses === 1 && !c.maxUses ? 'uso' : 'usos' }}</span>
                  </span>
                </span>
              </button>
            </li>
          } @empty {
            <li class="panel empty"><app-icon name="coupon" [size]="34" /><strong>Nenhum cupom criado</strong>Crie um código para dar desconto no caixa.</li>
          }
        </ul>
      } @else if (resource.error()) {
        <div class="panel empty"><app-icon name="error" [size]="30" /><strong>Os cupons não carregaram</strong>{{ message() }}</div>
      } @else {
        <div class="skeleton" style="height: 160px"></div>
      }
    </div>

    @if (editing(); as e) {
      <app-modal #modal [heading]="e === 'new' ? 'Novo cupom' : 'Editar cupom'" (closed)="editing.set(null)">
        <form id="coupon-form" class="form-grid" [formGroup]="form" (ngSubmit)="save()">
          <app-field label="Código" [control]="form.controls.code" hint="De 3 a 20 letras ou números, sem espaço">
            <input class="input code" formControlName="code" autocomplete="off" spellcheck="false" placeholder="VERAO10" />
          </app-field>
          <app-field class="half" label="Tipo de desconto" [control]="form.controls.type">
            <select class="input" formControlName="type">
              <option value="PERCENT">Porcentagem</option>
              <option value="FIXED">Valor em reais</option>
            </select>
          </app-field>
          @if (type() === 'PERCENT') {
            <app-field class="half" label="Desconto (%)" [control]="form.controls.value">
              <input class="input" type="number" inputmode="decimal" min="0" max="100" step="any" formControlName="value" />
            </app-field>
          } @else {
            <app-field class="half" label="Desconto (R$)" [control]="form.controls.value">
              <input class="input" appMoney formControlName="value" placeholder="0,00" />
            </app-field>
          }
          <app-field class="half" label="Compra mínima (R$)" [control]="form.controls.minTotal">
            <input class="input" appMoney formControlName="minTotal" placeholder="Sem mínimo" />
          </app-field>
          <app-field class="half" label="Válido até" [control]="form.controls.validUntil" hint="Vazio: sem validade">
            <input class="input" type="date" formControlName="validUntil" />
          </app-field>
          <app-field class="half" label="Limite de usos" [control]="form.controls.maxUses" hint="Vazio: sem limite">
            <input class="input" type="number" inputmode="numeric" min="1" formControlName="maxUses" />
          </app-field>
          <label class="check"><input type="checkbox" formControlName="active" />Ativo no caixa</label>
        </form>
        <footer>
          @if (e !== 'new') {
            <button class="btn danger" (click)="removing.set(e)">Excluir</button>
          }
          <button class="btn quiet" (click)="modal.close()">Cancelar</button>
          <button form="coupon-form" class="btn primary" [disabled]="busy()">Salvar cupom</button>
        </footer>
      </app-modal>
    }
    @if (removing(); as c) {
      <app-confirm
        [heading]="'Excluir ' + c.code + '?'"
        text="O código deixa de funcionar no caixa. As vendas que já usaram o cupom não mudam."
        (confirmed)="remove(c)"
        (closed)="removing.set(null)"
      />
    }
  `,
  styles: `
    .tickets {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
      gap: 1rem;
    }
    .tickets .empty {
      grid-column: 1 / -1;
    }
    /* Formato de tíquete: dois recortes na linha do picote. */
    .tickets button {
      --cut: 9px;
      --at: 128px;
      display: grid;
      grid-template-columns: var(--at) 1fr;
      width: 100%;
      min-height: 142px;
      padding: 0;
      border: 0;
      border-radius: 14px;
      background: var(--surface);
      text-align: left;
      mask:
        radial-gradient(circle var(--cut) at var(--at) 0, #0000 98%, #000) 0 0 / 100% 51% no-repeat,
        radial-gradient(circle var(--cut) at var(--at) 100%, #0000 98%, #000) 0 100% / 100% 51% no-repeat;
      transition: transform 0.25s var(--ease);
    }
    li {
      filter: drop-shadow(0 1px 2px rgb(23 20 46 / 0.16));
    }
    .tickets button:hover {
      transform: translateY(-3px);
    }
    .value {
      display: grid;
      place-items: center;
      padding: 0.5rem;
      background: var(--tape);
      color: var(--tape-ink);
      font-size: 1.75rem;
      font-weight: 750;
      font-stretch: 85%;
      letter-spacing: -0.02em;
      border-right: 2px dashed rgb(42 34 5 / 0.45);
    }
    .off .value {
      background: var(--hover);
      color: var(--muted);
    }
    .info {
      display: grid;
      align-content: center;
      gap: 0.1rem;
      padding: 0.9rem 1.2rem;
    }
    .info strong {
      font-size: 1.12rem;
      font-stretch: 108%;
    }
    .info .row {
      margin-top: 0.45rem;
    }
    .code {
      text-transform: uppercase;
    }
    .code::placeholder {
      text-transform: none;
    }
  `,
})
export class CouponsPage {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  protected readonly brl = brl;
  protected resource = httpResource<Coupon[]>(() => '/api/coupons');
  protected list = latest(this.resource);
  protected message = computed(() => errorMessage(this.resource.error()));
  protected editing = signal<Coupon | 'new' | null>(null);
  protected removing = signal<Coupon | null>(null);
  protected busy = signal(false);

  protected form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[A-Za-z0-9]{3,20}$/)],
    }),
    type: new FormControl<Coupon['type']>('PERCENT', { nonNullable: true }),
    value: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    minTotal: new FormControl<number | null>(null),
    validUntil: new FormControl<string | null>(null),
    maxUses: new FormControl<number | null>(null, Validators.min(1)),
    active: new FormControl(true, { nonNullable: true }),
  });
  protected type = toSignal(this.form.controls.type.valueChanges, { initialValue: 'PERCENT' });

  protected stateOf(c: Coupon): string {
    if (!c.active) return 'Desativado';
    if (c.validUntil && c.validUntil < isoDate(new Date())) return 'Vencido';
    return c.maxUses && c.uses >= c.maxUses ? 'Esgotado' : 'Ativo';
  }

  protected open(coupon: Coupon | 'new'): void {
    this.form.reset(coupon === 'new' ? {} : coupon);
    this.editing.set(coupon);
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const editing = this.editing();
    const body = { ...this.form.getRawValue(), validUntil: this.form.value.validUntil || null };
    this.busy.set(true);
    try {
      await firstValueFrom(
        editing === 'new' || !editing
          ? this.http.post('/api/coupons', body)
          : this.http.put(`/api/coupons/${editing.id}`, body),
      );
      this.editing.set(null);
      this.resource.reload();
      this.toasts.good(`Cupom ${body.code.toUpperCase()} salvo.`);
    } catch (error) {
      showFieldErrors(this.form, error);
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(coupon: Coupon): Promise<void> {
    this.removing.set(null);
    try {
      await firstValueFrom(this.http.delete(`/api/coupons/${coupon.id}`));
      this.editing.set(null);
      this.resource.reload();
      this.toasts.good(`Cupom ${coupon.code} excluído.`);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    }
  }
}

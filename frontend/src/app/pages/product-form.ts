import { HttpClient } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { errorMessage, showFieldErrors } from '../core/http';
import { Catalog, Product } from '../core/models';
import { Toasts } from '../core/toasts';
import { Field } from '../ui/field';
import { Garment } from '../ui/garment';
import { MoneyInput } from '../ui/inputs';
import { Modal } from '../ui/modal';

const required = Validators.required;

/** Cadastro, edição ou cópia de produto, com a peça desenhada conforme as escolhas. */
@Component({
  selector: 'app-product-form',
  imports: [Field, Garment, Modal, MoneyInput, ReactiveFormsModule],
  template: `
    <app-modal #modal [heading]="copy() ? 'Nova variação' : product() ? 'Editar produto' : 'Novo produto'" kind="side" (closed)="closed.emit()">
      <div class="preview">
        <app-garment [kind]="category()?.garment ?? 'TSHIRT'" [color]="color()?.hex ?? '#a7a3c4'" />
        <p class="muted">
          @if (margin() !== null) {
            Margem de <strong>{{ margin() }}%</strong> sobre o preço de venda
          } @else {
            A peça muda de cor e forma conforme você preenche
          }
        </p>
      </div>
      <form id="product-form" class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <app-field label="Descrição" [control]="form.controls.description">
          <input class="input" formControlName="description" placeholder="Camiseta algodão pima" />
        </app-field>
        <app-field class="half" label="Categoria" [control]="form.controls.categoryId">
          <select class="input" formControlName="categoryId">
            <option [ngValue]="null" disabled>Selecione</option>
            @for (c of catalog().categories; track c.id) {
              <option [ngValue]="c.id">{{ c.name }}</option>
            }
          </select>
        </app-field>
        <app-field class="half" label="Tamanho" [control]="form.controls.size">
          <select class="input" formControlName="size">
            <option value="" disabled>{{ category() ? 'Selecione' : 'Escolha a categoria' }}</option>
            @for (s of category()?.sizeChart?.sizes; track s) {
              <option [value]="s">{{ s }}</option>
            }
          </select>
        </app-field>
        <app-field class="half" label="Marca" [control]="form.controls.brandId">
          <select class="input" formControlName="brandId">
            <option [ngValue]="null" disabled>Selecione</option>
            @for (b of catalog().brands; track b.id) {
              <option [ngValue]="b.id">{{ b.name }}</option>
            }
          </select>
        </app-field>
        <app-field class="half" label="Cor" [control]="form.controls.colorId">
          <select class="input" formControlName="colorId">
            <option [ngValue]="null" disabled>Selecione</option>
            @for (c of catalog().colors; track c.id) {
              <option [ngValue]="c.id">{{ c.name }}</option>
            }
          </select>
        </app-field>
        <app-field class="half" label="Custo (R$)" [control]="form.controls.costPrice">
          <input class="input" appMoney formControlName="costPrice" placeholder="0,00" />
        </app-field>
        <app-field class="half" label="Preço de venda (R$)" [control]="form.controls.salePrice">
          <input class="input" appMoney formControlName="salePrice" placeholder="0,00" />
        </app-field>
        @if (isNew()) {
          <app-field class="half" label="Quantidade inicial" [control]="form.controls.quantity">
            <input class="input" type="number" inputmode="numeric" min="0" formControlName="quantity" />
          </app-field>
        }
        <app-field class="half" label="Avisar quando restar" [control]="form.controls.minQuantity">
          <input class="input" type="number" inputmode="numeric" min="0" formControlName="minQuantity" />
        </app-field>
      </form>
      <footer>
        <button type="button" class="btn quiet" (click)="modal.close()">Cancelar</button>
        <button form="product-form" class="btn primary" [disabled]="busy()">{{ busy() ? 'Salvando...' : 'Salvar produto' }}</button>
      </footer>
    </app-modal>
  `,
  styles: `
    .preview {
      display: flex;
      align-items: center;
      gap: 1.2rem;
      margin-bottom: 1.3rem;
      padding: 0.8rem 1.2rem;
      border-radius: var(--radius);
      background: var(--surface-2);
    }
    app-garment {
      width: 92px;
      flex: none;
    }
    strong {
      color: var(--ink);
    }
  `,
})
export class ProductForm {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  catalog = input.required<Catalog>();
  product = input<Product | null>(null);
  copy = input(false);
  closed = output<void>();
  saved = output<Product>();
  protected busy = signal(false);
  protected isNew = computed(() => !this.product() || this.copy());

  protected form = new FormGroup({
    description: new FormControl('', { nonNullable: true, validators: required }),
    categoryId: new FormControl<number | null>(null, required),
    size: new FormControl('', { nonNullable: true, validators: required }),
    brandId: new FormControl<number | null>(null, required),
    colorId: new FormControl<number | null>(null, required),
    costPrice: new FormControl<number | null>(null, required),
    salePrice: new FormControl<number | null>(null, [required, Validators.min(0.01)]),
    quantity: new FormControl(0, { nonNullable: true, validators: [required, Validators.min(0)] }),
    minQuantity: new FormControl(3, { nonNullable: true, validators: [required, Validators.min(0)] }),
  });
  private value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected category = computed(() => this.catalog().categories.find((c) => c.id === this.value().categoryId));
  protected color = computed(() => this.catalog().colors.find((c) => c.id === this.value().colorId));
  protected margin = computed(() => {
    const { costPrice, salePrice } = this.value();
    return costPrice != null && salePrice ? Math.round(((salePrice - costPrice) / salePrice) * 100) : null;
  });

  constructor() {
    effect(() => {
      const p = this.product();
      if (!p) return;
      this.form.patchValue({
        description: p.description,
        categoryId: p.category.id,
        size: this.copy() ? '' : p.size,
        brandId: p.brand.id,
        colorId: p.color.id,
        costPrice: p.costPrice,
        salePrice: p.salePrice,
        minQuantity: p.minQuantity,
      });
    });
    // Trocar de categoria pode invalidar o tamanho já escolhido.
    effect(() => {
      const sizes = this.category()?.sizeChart.sizes;
      const size = this.form.controls.size;
      if (sizes && size.value && !sizes.includes(size.value)) size.setValue('');
    });
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    const body = this.form.getRawValue();
    try {
      const saved = await firstValueFrom(
        this.isNew()
          ? this.http.post<Product>('/api/products', body)
          : this.http.put<Product>(`/api/products/${this.product()!.id}`, body),
      );
      this.toasts.good(`${saved.description} salvo.`);
      this.saved.emit(saved);
    } catch (error) {
      showFieldErrors(this.form, error);
      this.toasts.danger(errorMessage(error));
      this.busy.set(false);
    }
  }
}

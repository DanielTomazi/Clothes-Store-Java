import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { errorMessage, latest } from '../core/http';
import { Brand, Catalog, Category, Color, GarmentKind, GARMENTS } from '../core/models';
import { Toasts } from '../core/toasts';
import { Garment } from '../ui/garment';
import { Icon } from '../ui/icon';
import { Modal } from '../ui/modal';

type Kind = 'categories' | 'brands' | 'colors';
interface Draft {
  id: number | null;
  name: string;
  hex: string;
  garment: GarmentKind;
  sizeChartId: number | null;
}
const LABELS: Record<Kind, { tab: string; add: string; edit: string }> = {
  categories: { tab: 'Categorias', add: 'Nova categoria', edit: 'Editar categoria' },
  brands: { tab: 'Marcas', add: 'Nova marca', edit: 'Editar marca' },
  colors: { tab: 'Cores', add: 'Nova cor', edit: 'Editar cor' },
};

/** Listas de apoio dos produtos. */
@Component({
  selector: 'app-catalog-editor',
  imports: [FormsModule, Garment, Icon, Modal],
  template: `
    <div class="row head">
      <div class="segmented" role="group" aria-label="Lista">
        @for (k of kinds; track k) {
          <button [attr.aria-pressed]="kind() === k" (click)="kind.set(k)">{{ labels[k].tab }}</button>
        }
      </div>
      <button class="btn" (click)="open(null)"><app-icon name="plus" />{{ labels[kind()].add }}</button>
    </div>
    @if (catalog(); as c) {
      <ul>
        @switch (kind()) {
          @case ('categories') {
            @for (x of c.categories; track x.id) {
              <li><button (click)="open(x)"><app-garment [kind]="x.garment" color="#8f8ab8" />{{ x.name }}<small class="muted">{{ x.sizeChart.name }}</small></button></li>
            }
          }
          @case ('brands') {
            @for (x of c.brands; track x.id) {
              <li><button (click)="open(x)">{{ x.name }}</button></li>
            }
          }
          @case ('colors') {
            @for (x of c.colors; track x.id) {
              <li><button (click)="open(x)"><i [style.background]="x.hex"></i>{{ x.name }}</button></li>
            }
          }
        }
      </ul>
    }

    @if (draft(); as d) {
      <app-modal #modal [heading]="d.id ? labels[kind()].edit : labels[kind()].add" (closed)="draft.set(null)">
        <form id="catalog-form" class="form-grid" (ngSubmit)="save(d)">
          <label>Nome <input class="input" name="name" required maxlength="60" autocomplete="off" [(ngModel)]="d.name" /></label>
          @if (kind() === 'colors') {
            <label>Cor <input class="picker" type="color" name="hex" [(ngModel)]="d.hex" /></label>
          }
          @if (kind() === 'categories') {
            <label>
              Grade de tamanhos
              <select class="input" name="chart" required [(ngModel)]="d.sizeChartId">
                @for (s of catalog()!.sizeCharts; track s.id) {
                  <option [ngValue]="s.id">{{ s.name }} ({{ s.sizes[0] }}{{ s.sizes.length > 1 ? ' a ' + s.sizes[s.sizes.length - 1] : '' }})</option>
                }
              </select>
            </label>
            <div class="shapes" role="radiogroup" aria-label="Silhueta">
              @for (g of garments; track g) {
                <label [class.on]="d.garment === g">
                  <input class="sr-only" type="radio" name="garment" [value]="g" [(ngModel)]="d.garment" />
                  <app-garment [kind]="g" color="#8472f5" />{{ garmentNames[g] }}
                </label>
              }
            </div>
          }
        </form>
        <footer>
          @if (d.id) {
            <button class="btn danger" (click)="remove(d)">Excluir</button>
          }
          <button class="btn quiet" (click)="modal.close()">Cancelar</button>
          <button form="catalog-form" class="btn primary" [disabled]="busy()">Salvar</button>
        </footer>
      </app-modal>
    }
  `,
  styles: `
    .head {
      justify-content: space-between;
      margin-bottom: 1rem;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    li button {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 46px;
      padding: 0 0.95rem;
      border: 1px solid var(--line);
      border-radius: 11px;
      background: var(--surface-2);
      font-weight: 550;
    }
    li button:hover {
      border-color: var(--primary);
    }
    li app-garment {
      width: 28px;
    }
    li i {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      box-shadow: 0 0 0 1px var(--line-strong);
    }
    form label {
      display: grid;
      gap: 0.35rem;
      font-weight: 550;
    }
    .picker {
      width: 100%;
      height: 60px;
      padding: 4px;
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-s);
      background: var(--surface);
      cursor: pointer;
    }
    .shapes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 0.5rem;
    }
    .shapes label {
      justify-items: center;
      padding: 0.6rem 0.3rem;
      border: 1.5px solid var(--line);
      border-radius: 11px;
      font-size: 0.9rem;
      cursor: pointer;
    }
    .shapes label.on {
      border-color: var(--primary);
      background: var(--primary-soft);
    }
    .shapes label:focus-within {
      outline: 2.5px solid var(--primary);
      outline-offset: 2px;
    }
    .shapes app-garment {
      width: 52px;
    }
  `,
})
export class CatalogEditor {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  protected readonly labels = LABELS;
  protected readonly kinds = Object.keys(LABELS) as Kind[];
  protected readonly garmentNames = GARMENTS;
  protected readonly garments = Object.keys(GARMENTS) as GarmentKind[];
  protected kind = signal<Kind>('categories');
  protected draft = signal<Draft | null>(null);
  protected busy = signal(false);
  private resource = httpResource<Catalog>(() => '/api/catalog');
  protected catalog = latest(this.resource);
  private url = computed(() => `/api/catalog/${this.kind()}`);

  protected open(item: Brand | Color | Category | null): void {
    this.draft.set({
      id: item?.id ?? null,
      name: item?.name ?? '',
      hex: item && 'hex' in item ? item.hex : '#5b45e0',
      garment: item && 'garment' in item ? item.garment : 'TSHIRT',
      sizeChartId: item && 'sizeChart' in item ? item.sizeChart.id : (this.catalog()?.sizeCharts[0]?.id ?? null),
    });
  }

  protected save(draft: Draft): Promise<void> {
    if (!draft.name.trim()) return Promise.resolve();
    return this.run(
      draft.id ? this.http.put(`${this.url()}/${draft.id}`, draft) : this.http.post(this.url(), draft),
      `${draft.name.trim()} salvo.`,
    );
  }
  /** Sem segunda confirmação: a API recusa a exclusão se algum produto usar o item. */
  protected remove(draft: Draft): Promise<void> {
    return this.run(this.http.delete(`${this.url()}/${draft.id}`), `${draft.name} excluído.`);
  }

  private async run(request: Observable<unknown>, done: string): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(request);
      this.draft.set(null);
      this.resource.reload();
      this.toasts.good(done);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

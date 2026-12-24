import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { BrlPipe, isoDate, MaskPipe, WhenPipe } from '../core/format';
import { errorMessage, latest, showFieldErrors } from '../core/http';
import { Address, Employee, Office, Permission } from '../core/models';
import { Session } from '../core/session';
import { Toasts } from '../core/toasts';
import { Confirm } from '../ui/confirm';
import { Field } from '../ui/field';
import { Icon } from '../ui/icon';
import { MaskInput, MoneyInput } from '../ui/inputs';
import { Modal } from '../ui/modal';

const PERMISSIONS: { id: Permission; name: string; detail: string }[] = [
  { id: 'DASHBOARD', name: 'Ver o painel', detail: 'Faturamento, lucro e meta' },
  { id: 'SALE', name: 'Vender', detail: 'Caixa, histórico e cancelamento' },
  { id: 'PRODUCT', name: 'Gerir produtos', detail: 'Catálogo, estoque e cupons' },
  { id: 'CUSTOMER', name: 'Gerir clientes', detail: 'Cadastro e histórico de compras' },
  { id: 'EMPLOYEE', name: 'Gerir equipe', detail: 'Funcionários, cargos e salários' },
];
const text = (...more: ValidatorFn[]) =>
  new FormControl('', { nonNullable: true, validators: [Validators.required, ...more] });

interface Question {
  heading: string;
  text: string;
  action: string;
  run: () => Observable<unknown>;
  done: string;
}

@Component({
  selector: 'app-team',
  imports: [BrlPipe, Confirm, Field, Icon, MaskInput, MaskPipe, Modal, MoneyInput, ReactiveFormsModule, WhenPipe],
  templateUrl: './team.html',
  styles: `
    .offices {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
      gap: 1rem;
    }
    .offices button {
      display: grid;
      align-content: start;
      gap: 0.8rem;
      width: 100%;
      height: 100%;
      padding: 1.2rem 1.3rem;
      text-align: left;
      transition: border-color 0.15s;
    }
    .offices button:hover {
      border-color: var(--primary);
    }
    .offices strong {
      font-size: 1.1rem;
    }
    legend,
    h3 {
      grid-column: 1 / -1;
      margin-top: 0.4rem;
    }
    fieldset {
      display: grid;
      gap: 0.5rem;
      margin: 1.2rem 0 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0 0 0.5rem;
      font-weight: 550;
    }
    .check small {
      display: block;
    }
    .cep {
      display: flex;
      gap: 0.5rem;
    }
  `,
})
export class TeamPage {
  private http = inject(HttpClient);
  private toasts = inject(Toasts);
  protected session = inject(Session);
  protected readonly permissions = PERMISSIONS;
  protected readonly today = isoDate(new Date());

  protected tab = signal<'people' | 'offices'>('people');
  protected people = httpResource<Employee[]>(() => '/api/employees');
  protected offices = httpResource<Office[]>(() => '/api/offices');
  protected peopleList = latest(this.people);
  protected officeList = latest(this.offices);
  protected message = computed(() => errorMessage(this.people.error() ?? this.offices.error()));

  protected editing = signal<Employee | 'new' | null>(null);
  protected office = signal<Office | 'new' | null>(null);
  protected question = signal<Question | null>(null);
  protected granted = signal<Permission[]>([]);
  protected busy = signal(false);
  protected searching = signal(false);

  protected form = new FormGroup({
    name: text(),
    cpf: text(Validators.minLength(11)),
    email: text(Validators.email),
    phone: text(Validators.minLength(10)),
    birthDate: text(),
    admissionDate: text(),
    salary: new FormControl<number | null>(null, Validators.required),
    officeId: new FormControl<number | null>(null, Validators.required),
    address: new FormGroup({
      cep: text(Validators.minLength(8)),
      street: text(),
      number: text(),
      neighborhood: text(),
      city: text(),
      state: text(Validators.minLength(2)),
    }),
  });
  protected officeName = text();

  protected openPerson(person: Employee | 'new'): void {
    this.form.reset(person === 'new' ? {} : { ...person, officeId: person.office.id });
    this.editing.set(person);
  }
  protected openOffice(office: Office | 'new'): void {
    this.officeName.reset(office === 'new' ? '' : office.name);
    this.granted.set(office === 'new' ? [] : office.permissions);
    this.office.set(office);
  }
  protected grant(permission: Permission): void {
    this.granted.update((all) =>
      all.includes(permission) ? all.filter((p) => p !== permission) : [...all, permission],
    );
  }

  protected async findCep(): Promise<void> {
    const address = this.form.controls.address;
    this.searching.set(true);
    try {
      const found = await firstValueFrom(this.http.get<Address>(`/api/cep/${address.value.cep}`));
      address.patchValue({
        street: found.street ?? '',
        neighborhood: found.neighborhood ?? '',
        city: found.city,
        state: found.state,
      });
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    } finally {
      this.searching.set(false);
    }
  }

  protected savePerson(): Promise<void> {
    this.form.markAllAsTouched();
    const editing = this.editing();
    const isNew = editing === 'new';
    return this.submit(
      this.form,
      () => {
        const body = this.form.getRawValue();
        return isNew
          ? this.http.post('/api/employees', body)
          : this.http.put(`/api/employees/${(editing as Employee).id}`, body);
      },
      isNew ? 'Funcionário cadastrado. A senha inicial é o CPF, só números.' : 'Cadastro atualizado.',
    );
  }

  protected saveOffice(): Promise<void> {
    this.officeName.markAsTouched();
    const office = this.office();
    return this.submit(
      new FormGroup({ name: this.officeName }),
      () => {
        const body = { name: this.officeName.value, permissions: this.granted() };
        return office === 'new'
          ? this.http.post('/api/offices', body)
          : this.http.put(`/api/offices/${(office as Office).id}`, body);
      },
      'Cargo salvo. As permissões já estão valendo.',
    );
  }

  protected askRemovePerson(person: Employee): void {
    this.question.set({
      heading: `Remover ${person.name}?`,
      text: 'O acesso ao sistema é cortado na hora. As vendas feitas por esta pessoa continuam no histórico.',
      action: 'Remover',
      run: () => this.http.delete(`/api/employees/${person.id}`),
      done: `${person.name} não tem mais acesso.`,
    });
  }
  protected askReset(person: Employee): void {
    this.question.set({
      heading: 'Redefinir a senha?',
      text: `A senha de ${person.name} volta a ser o CPF, e uma nova será pedida no próximo acesso.`,
      action: 'Redefinir senha',
      run: () => this.http.post(`/api/employees/${person.id}/reset-password`, {}),
      done: 'Senha redefinida para o CPF.',
    });
  }
  protected askRemoveOffice(office: Office): void {
    this.question.set({
      heading: `Excluir o cargo ${office.name}?`,
      text: 'Só é possível excluir um cargo sem funcionários.',
      action: 'Excluir',
      run: () => this.http.delete(`/api/offices/${office.id}`),
      done: `Cargo ${office.name} excluído.`,
    });
  }

  protected async answer(question: Question): Promise<void> {
    this.question.set(null);
    try {
      await firstValueFrom(question.run());
      this.finish(question.done);
    } catch (error) {
      this.toasts.danger(errorMessage(error));
    }
  }

  private async submit(form: FormGroup, send: () => Observable<unknown>, done: string): Promise<void> {
    if (form.invalid) return;
    this.busy.set(true);
    try {
      await firstValueFrom(send());
      this.finish(done);
    } catch (error) {
      showFieldErrors(form, error);
      this.toasts.danger(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  private finish(message: string): void {
    this.editing.set(null);
    this.office.set(null);
    this.people.reload();
    this.offices.reload();
    this.toasts.good(message);
  }
}

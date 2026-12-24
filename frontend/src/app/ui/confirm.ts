import { Component, input, output } from '@angular/core';
import { Modal } from './modal';

@Component({
  selector: 'app-confirm',
  imports: [Modal],
  template: `
    <app-modal #modal [heading]="heading()" (closed)="closed.emit()">
      <p class="muted">{{ text() }}</p>
      <footer>
        <button class="btn quiet" (click)="modal.close()">Voltar</button>
        <button class="btn danger" (click)="confirmed.emit()">{{ action() }}</button>
      </footer>
    </app-modal>
  `,
})
export class Confirm {
  heading = input.required<string>();
  text = input.required<string>();
  action = input('Excluir');
  confirmed = output<void>();
  closed = output<void>();
}

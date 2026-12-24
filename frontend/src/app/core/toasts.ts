import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  kind: 'good' | 'danger' | 'info';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class Toasts {
  private next = 0;
  readonly list = signal<Toast[]>([]);

  good = (text: string) => this.show('good', text);
  danger = (text: string) => this.show('danger', text);
  info = (text: string) => this.show('info', text);

  close(id: number): void {
    this.list.update((all) => all.filter((t) => t.id !== id));
  }

  private show(kind: Toast['kind'], text: string): void {
    const id = this.next++;
    this.list.update((all) => [...all.slice(-2), { id, kind, text }]);
    setTimeout(() => this.close(id), kind === 'danger' ? 7000 : 4500);
  }
}

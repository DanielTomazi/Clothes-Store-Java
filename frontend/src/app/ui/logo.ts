import { Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  template: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#5b45e0" />
    <path d="M8 7h16l-9.5 8.2L24 17.5V21l-7.5 5.5L10 24l9-6.200L8 14.500z" fill="#fff" />
  </svg>`,
  styles: `
    :host {
      display: block;
      width: 34px;
      flex: none;
    }
    svg {
      display: block;
    }
  `,
})
export class Logo {}

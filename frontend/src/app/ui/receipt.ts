import { Component, computed, inject, input } from '@angular/core';
import { BrlPipe, WhenPipe } from '../core/format';
import { PAYMENTS, Sale } from '../core/models';
import { Session } from '../core/session';

/** Recibo em formato de cupom. É também o que sai na impressora. */
@Component({
  selector: 'app-receipt',
  imports: [BrlPipe, WhenPipe],
  template: `
    @let s = sale();
    <div class="receipt num">
      <strong class="store">{{ session.storeName() }}</strong>
      <p>Venda nº {{ s.id }}<br />{{ s.moment | when }}</p>
      @if (s.status === 'CANCELLED') {
        <p class="cancelled">Cancelada em {{ s.cancelledAt | when }}<br />{{ s.cancelReason }}</p>
      }
      <ul>
        @for (item of s.items; track $index) {
          <li>
            <span>{{ item.description }}, {{ item.color }}, {{ item.size }}<small>{{ item.quantity }} x {{ item.unitPrice | brl }}</small></span>
            <span>{{ item.subtotal | brl }}</span>
          </li>
        }
      </ul>
      <dl>
        @if (s.discount) {
          <div><dt>Subtotal</dt><dd>{{ s.subtotal | brl }}</dd></div>
          <div><dt>Desconto ({{ s.couponCode }})</dt><dd>-{{ s.discount | brl }}</dd></div>
        }
        <div class="total"><dt>Total</dt><dd>{{ s.total | brl }}</dd></div>
        <div><dt>{{ method() }}</dt><dd>{{ s.payment === 'MONEY_CREDIT' ? '' : (s.cashReceived ?? s.total | brl) }}</dd></div>
        @if (s.payment === 'MONEY_CREDIT') {
          <div><dt>Em dinheiro</dt><dd>{{ s.cashReceived | brl }}</dd></div>
          <div><dt>No crédito</dt><dd>{{ s.total - s.cashAmount! | brl }}</dd></div>
        }
        @if (s.change) {
          <div><dt>Troco</dt><dd>{{ s.change | brl }}</dd></div>
        }
      </dl>
      <p>Cliente: {{ s.customerName ?? 'não informado' }}<br />Atendimento: {{ s.sellerName }}</p>
      <p class="note">Comprovante sem valor fiscal</p>
    </div>
  `,
  styles: `
    /* O cupom é papel: fica claro nos dois temas. */
    .receipt {
      --zig: 7px;
      display: grid;
      gap: 0.9rem;
      width: min(340px, 100%);
      margin: 0.25rem auto;
      padding: 1.6rem 1.4rem 1.9rem;
      background: #fffdf5;
      color: #25212f;
      font-size: 0.92rem;
      font-stretch: 88%;
      mask:
        conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / calc(2 * var(--zig)) 100%;
    }
    :host {
      display: block;
      filter: drop-shadow(0 2px 7px rgb(23 20 46 / 0.2));
    }
    .store {
      font-size: 1.25rem;
      font-stretch: 115%;
      text-align: center;
    }
    p {
      text-align: center;
    }
    .cancelled {
      padding: 0.5rem;
      border: 1.5px solid #c02c46;
      color: #a81f38;
      font-weight: 600;
    }
    ul,
    dl {
      display: grid;
      gap: 0.5rem;
      padding-top: 0.9rem;
      border-top: 1.5px dashed #b9b3a2;
    }
    li,
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
    }
    li span:last-child,
    dd {
      white-space: nowrap;
    }
    small {
      display: block;
      color: #6b6474;
    }
    .total {
      font-size: 1.35rem;
      font-weight: 700;
    }
    .note {
      font-size: 0.82rem;
      color: #6b6474;
    }
  `,
})
export class Receipt {
  protected session = inject(Session);
  sale = input.required<Sale>();
  protected method = computed(() => {
    const { payment, installments } = this.sale();
    return PAYMENTS[payment] + (installments && installments > 1 ? ` em ${installments}x` : '');
  });
}

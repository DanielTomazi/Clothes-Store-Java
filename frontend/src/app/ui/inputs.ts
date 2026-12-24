import { Directive, ElementRef, forwardRef, inject, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { mask, MaskKind } from '../core/format';

/** Base dos campos que mostram um texto formatado e guardam outro valor no formulário. */
@Directive({
  host: { '(input)': 'typed()', '(blur)': 'touched()' },
})
abstract class FormattedInput<T> implements ControlValueAccessor {
  protected element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected changed: (value: T) => void = () => {};
  protected touched: () => void = () => {};

  abstract parse(text: string): T;
  abstract format(value: T): string;

  typed(): void {
    const value = this.parse(this.element.value);
    this.element.value = this.format(value);
    this.changed(value);
  }
  writeValue(value: T): void {
    this.element.value = this.format(value);
  }
  registerOnChange(fn: (value: T) => void): void {
    this.changed = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.touched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.element.disabled = disabled;
  }
}

/** Valor em reais digitado como em maquininha: os números entram pelos centavos. */
@Directive({
  selector: 'input[appMoney]',
  host: { inputmode: 'numeric', autocomplete: 'off' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInput), multi: true }],
})
export class MoneyInput extends FormattedInput<number | null> {
  private formatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });

  parse(text: string): number | null {
    const cents = text.replace(/\D/g, '').slice(0, 10);
    return cents ? Number(cents) / 100 : null;
  }
  format(value: number | null): string {
    return value == null ? '' : this.formatter.format(value);
  }
}

/** Máscara de CPF, CEP ou telefone. O formulário recebe só os números. */
@Directive({
  selector: 'input[appMask]',
  host: { inputmode: 'numeric' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MaskInput), multi: true }],
})
export class MaskInput extends FormattedInput<string> {
  appMask = input.required<MaskKind>();

  parse(text: string): string {
    return mask(text, this.appMask()).replace(/\D/g, '');
  }
  format(value: string): string {
    return mask(value, this.appMask());
  }
}

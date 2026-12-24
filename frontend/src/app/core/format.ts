import { Pipe, PipeTransform } from '@angular/core';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto', style: 'short' });

export const brl = (value: number) => money.format(value);
export const short = (value: number) => compact.format(value);

/** "2026-03-01" sozinho seria lido como UTC e voltaria um dia; com hora, é horário local. */
export const parseDate = (iso: string) => new Date(iso.length === 10 ? iso + 'T00:00' : iso);

export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const digits = (value: string) => value.replace(/\D/g, '');

const MASKS = {
  cpf: (d: string) =>
    d
      .slice(0, 11)
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2'),
  cep: (d: string) => d.slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2'),
  phone: (d: string) =>
    d
      .slice(0, 11)
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4,5})(\d{4})$/, '$1-$2'),
};
export type MaskKind = keyof typeof MASKS;
export const mask = (value: string | null | undefined, kind: MaskKind) => MASKS[kind](digits(value ?? ''));

@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  transform = (value: number | null | undefined) => (value == null ? '' : brl(value));
}

@Pipe({ name: 'mask' })
export class MaskPipe implements PipeTransform {
  transform = (value: string | null | undefined, kind: MaskKind) => mask(value, kind);
}

@Pipe({ name: 'when' })
export class WhenPipe implements PipeTransform {
  transform(value: string | null | undefined, kind: 'date' | 'full' = 'full'): string {
    if (!value) return '';
    return (kind === 'date' ? date : dateTime).format(parseDate(value));
  }
}

@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform {
  transform(value: string): string {
    const minutes = Math.round((parseDate(value).getTime() - Date.now()) / 60000);
    if (minutes > -1) return 'agora';
    if (minutes > -60) return relative.format(minutes, 'minute');
    if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour');
    return relative.format(Math.round(minutes / 1440), 'day');
  }
}

import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import {
  Banknote, Bell, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Copy, CreditCard, Download, Eye, EyeOff,
  GripVertical, House, IconNode, Info, KeyRound, LayoutGrid, List, LogOut, Menu, Minus, Moon, PackagePlus, Pencil,
  Plus, Printer, QrCode, ReceiptText, RotateCcw, Search, Settings, Shirt, ShoppingBag, SlidersHorizontal, Sun,
  Table, Target, TicketPercent, Trash2, TriangleAlert, UserPlus, UserRound, Users, WalletCards, X,
} from 'lucide';

const ICONS = {
  alert: TriangleAlert, bag: ShoppingBag, bell: Bell, box: PackagePlus, card: CreditCard, cash: Banknote,
  check: CircleCheck, close: X, copy: Copy, coupon: TicketPercent, download: Download, edit: Pencil,
  error: CircleAlert, eye: Eye, 'eye-off': EyeOff, grid: LayoutGrid, grip: GripVertical, home: House, info: Info,
  key: KeyRound, left: ChevronLeft, list: List, logout: LogOut, menu: Menu, minus: Minus, moon: Moon, pix: QrCode,
  plus: Plus, print: Printer, receipt: ReceiptText, right: ChevronRight, search: Search, settings: Settings,
  shirt: Shirt, sliders: SlidersHorizontal, split: WalletCards, sun: Sun, table: Table, target: Target,
  team: UserRound, trash: Trash2, undo: RotateCcw, 'user-plus': UserPlus, users: Users,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `<svg
    [attr.width]="size()"
    [attr.height]="size()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.9"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    [innerHTML]="shapes()"
  ></svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
})
export class Icon {
  private sanitizer = inject(DomSanitizer);
  name = input.required<IconName>();
  size = input(20);

  // Seguro: o conteúdo vem só da lista fixa acima.
  protected shapes = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      (ICONS[this.name()] as IconNode)
        .map(([tag, attrs]) => {
          const list = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`);
          return `<${tag} ${list.join(' ')}/>`;
        })
        .join(''),
    ),
  );
}

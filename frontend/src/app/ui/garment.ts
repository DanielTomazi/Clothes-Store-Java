import { Component, computed, input } from '@angular/core';
import { GarmentKind } from '../core/models';

/** Contorno da peça e linhas de costura, em uma prancheta de 100 por 100. */
const SHAPES: Record<GarmentKind, { body: string[]; seams: string[] }> = {
  TSHIRT: {
    body: ['M36 14 L18 21 L5 40 L19 50 L26 43 L26 88 L74 88 L74 43 L81 50 L95 40 L82 21 L64 14 C60 24 40 24 36 14Z'],
    seams: ['M26 43 L27 32', 'M74 43 L73 32', 'M33 15.5 C38 29 62 29 67 15.5', 'M26 83.5 L74 83.5', 'M8.5 42.5 L21 48'],
  },
  SHIRT: {
    body: ['M37 13 L21 20 L9 72 L20 76 L28 47 L28 90 L72 90 L72 47 L80 76 L91 72 L79 20 L63 13 L50 20Z'],
    seams: ['M37 13 L43 28 L50 20 L57 28 L63 13', 'M50 20 L50 90', 'M10.5 67 L21.5 71', 'M89.5 67 L78.5 71', 'M58 42 L67 42 L67 52 L62.5 55 L58 52Z', 'M53 34 h.1', 'M53 46 h.1', 'M53 58 h.1', 'M53 70 h.1', 'M53 82 h.1'],
  },
  PANTS: {
    body: ['M30 8 L70 8 L77 93 L56 93 L50 38 L44 93 L23 93Z'],
    seams: ['M29.5 15 L70.5 15', 'M50 15 L50 38', 'M29 17 C33 27 37 27 40 16', 'M71 17 C67 27 63 27 60 16', 'M23.3 88.5 L44.4 88.5', 'M55.6 88.5 L76.7 88.5', 'M50 30 C46 29 46 22 46 16'],
  },
  SHORTS: {
    body: ['M26 22 L74 22 L83 76 L55 78 L50 50 L45 78 L17 76Z'],
    seams: ['M25 30 L75 30', 'M50 30 L50 50', 'M24.5 33 C29 43 34 42 37 31', 'M75.5 33 C71 43 66 42 63 31', 'M18 71 L46 73', 'M82 71 L54 73'],
  },
  DRESS: {
    body: ['M37 8 L35 22 C38 30 38 36 36 42 L20 90 C38 95 62 95 80 90 L64 42 C62 36 62 30 65 22 L63 8 L59 8 C58 19 42 19 41 8Z'],
    seams: ['M36 42 C45 45 55 45 64 42', 'M43 48 L36 91', 'M50 48 L50 93', 'M57 48 L64 91', 'M39 26 C44 33 47 33 50 28 C53 33 56 33 61 26'],
  },
  SKIRT: {
    body: ['M34 18 L66 18 L84 80 C62 87 38 87 16 80Z'],
    seams: ['M32.5 25 L67.5 25', 'M41 25 L33 83', 'M47 25 L44 85', 'M53 25 L56 85', 'M59 25 L67 83'],
  },
  JACKET: {
    body: ['M37 12 L20 19 L8 74 L21 78 L28 50 L28 86 L72 86 L72 50 L79 78 L92 74 L80 19 L63 12 L50 16Z'],
    seams: ['M37 12 L33 25 L46 32 L50 16 L54 32 L67 25 L63 12', 'M50 24 L50 86', 'M28 79 L72 79', 'M9.5 68 L22.5 72', 'M90.5 68 L77.5 72', 'M33 40 h11 v10 l-5.500 3 l-5.500 -3Z', 'M56 40 h11 v10 l-5.500 3 l-5.500 -3Z', 'M34 62 L39 73', 'M66 62 L61 73'],
  },
  HOODIE: {
    body: ['M35 20 L20 26 L8 76 L21 80 L28 54 L28 88 L72 88 L72 54 L79 80 L92 76 L80 26 L65 20 C68 6 32 6 35 20Z'],
    seams: ['M35 20 C38 34 62 34 65 20', 'M40 18 C42 10 58 10 60 18 C58 27 42 27 40 18Z', 'M45 30 L44 44', 'M55 30 L56 44', 'M37 60 L63 60 L68 76 L32 76Z', 'M28 82 L72 82', 'M9.5 70 L22.5 74', 'M90.5 70 L77.500 74'],
  },
  SHOES: {
    body: ['M10 36 C18 42 28 40 34 32 L56 50 C66 57 90 55 92 68 L92 74 L8 74 C7 62 7 48 10 36Z'],
    seams: ['M8 67 L92 67', 'M38 36 L31 45', 'M44 41 L37 50', 'M50 46 L43 55', 'M56 50 L49 60', 'M72 55 C68 59 68 63 69 67', 'M11 52 C18 54 24 52 28 46'],
  },
  BAG: {
    body: ['M20 38 L80 38 L87 90 L13 90Z'],
    seams: ['M35 48 L35 28 C35 8 65 8 65 28 L65 48', 'M19 45 L81 45', 'M31 45 h8 v9 h-8Z', 'M61 45 h8 v9 h-8Z', 'M14 84 L86 84'],
  },
  CAP: {
    body: ['M16 60 C14 26 72 18 74 56 C86 57 95 63 97 70 C82 66 62 67 48 70 C34 72 18 70 16 60Z'],
    seams: ['M16 60 C32 66 56 62 74 56', 'M44 30 C38 40 36 52 38 63', 'M44 30 C54 36 60 46 60 60', 'M44 30 h.1'],
  },
};

@Component({
  selector: 'app-garment',
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      @for (d of shape().body; track d) {
        <path [attr.d]="d" [attr.fill]="color()" [attr.stroke]="outline()" stroke-width="1.6" stroke-linejoin="round" />
      }
      @for (d of shape().seams; track d) {
        <path [attr.d]="d" fill="none" [attr.stroke]="seam()" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class Garment {
  kind = input.required<GarmentKind>();
  color = input.required<string>();
  protected shape = computed(() => SHAPES[this.kind()]);

  private luminance = computed(() => {
    const n = parseInt(this.color().slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  });
  /** Costura clara em tecido escuro e escura em tecido claro. */
  protected seam = computed(() => (this.luminance() < 0.42 ? 'rgb(255 255 255 / 0.42)' : 'rgb(20 14 40 / 0.36)'));
  protected outline = computed(() =>
    this.luminance() < 0.42 ? 'rgb(255 255 255 / 0.28)' : 'rgb(20 14 40 / 0.3)',
  );
}

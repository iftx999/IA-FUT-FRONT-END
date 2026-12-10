import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Linhas de um campo de futebol (vista de cima). Decorativo: herda a cor de `color`. */
@Component({
  selector: 'app-desenho-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 680 1050" fill="none" stroke="currentColor" stroke-width="3">
      <rect x="20" y="20" width="640" height="1010" rx="4" />
      <line x1="20" y1="525" x2="660" y2="525" />
      <circle cx="340" cy="525" r="91.5" />
      <circle cx="340" cy="525" r="4" fill="currentColor" />
      <rect x="138" y="20" width="404" height="165" />
      <rect x="248" y="20" width="184" height="55" />
      <circle cx="340" cy="130" r="4" fill="currentColor" />
      <path d="M 267 185 A 91.5 91.5 0 0 0 413 185" />
      <rect x="138" y="865" width="404" height="165" />
      <rect x="248" y="975" width="184" height="55" />
      <circle cx="340" cy="920" r="4" fill="currentColor" />
      <path d="M 267 865 A 91.5 91.5 0 0 1 413 865" />
      <path d="M 20 40 A 20 20 0 0 0 40 20" />
      <path d="M 640 20 A 20 20 0 0 0 660 40" />
      <path d="M 20 1010 A 20 20 0 0 1 40 1030" />
      <path d="M 640 1030 A 20 20 0 0 1 660 1010" />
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
export class DesenhoCampo {}

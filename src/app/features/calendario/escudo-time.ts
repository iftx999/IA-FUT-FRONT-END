import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Escudo genérico com a sigla do time (adversários não têm escudo próprio, ver T006). O do clube
 * aparece em verde claro para se destacar nos confrontos.
 */
@Component({
  selector: 'app-escudo-time',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'escudo-time',
    '[class.nosso]': 'nosso()',
    '[class.grande]': "tamanho() === 'grande'",
    '[class.medio]': "tamanho() === 'medio'",
    'aria-hidden': 'true',
  },
  template: '{{ sigla() }}',
  styles: `
    :host {
      display: inline-grid;
      flex-shrink: 0;
      place-items: center;
      width: 1.875rem;
      height: 2.125rem;
      padding-bottom: 0.25rem;
      font-family: var(--gf-fonte-titulo);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #fff;
      background: var(--gf-gramado);
      clip-path: polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%);
    }

    :host(.nosso) {
      color: var(--gf-gramado);
      background: var(--gf-destaque-claro);
    }

    :host(.medio) {
      width: 3.25rem;
      height: 3.625rem;
      font-size: 1rem;
    }

    :host(.grande) {
      width: 4rem;
      height: 4.5rem;
      font-size: 1.25rem;
    }

    :host(.grande:not(.nosso)),
    :host(.medio:not(.nosso)) {
      color: var(--gf-gramado);
      background: #fff;
    }
  `,
})
export class EscudoTime {
  readonly sigla = input.required<string>();
  readonly nosso = input(false);
  readonly tamanho = input<'pequeno' | 'medio' | 'grande'>('pequeno');
}

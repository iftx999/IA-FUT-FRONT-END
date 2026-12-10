import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TipoCartao, rotuloCartao } from './rotulos';

/** Desenho do cartão (amarelo ou vermelho). Apresentação pura; as cores são fixas. */
@Component({
  selector: 'app-cartao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'rotulo()',
    '[class]': '"cartao " + tipo() + " " + tamanho()',
  },
  template: '',
  styles: `
    :host {
      display: inline-block;
      flex-shrink: 0;
      width: 0.875rem;
      height: 1.1875rem;
      border-radius: 0.1875rem;
      box-shadow:
        inset 0 -2px 0 rgb(0 0 0 / 12%),
        0 1px 2px rgb(16 32 27 / 20%);
      transform: rotate(6deg);
    }
    :host(.AMARELO) {
      background: var(--cartao-amarelo);
    }
    :host(.VERMELHO) {
      background: var(--cartao-vermelho);
    }
    :host(.medio) {
      width: 1.125rem;
      height: 1.5rem;
    }
    :host(.grande) {
      width: 1.5rem;
      height: 2rem;
      border-radius: 0.25rem;
    }
  `,
})
export class Cartao {
  readonly tipo = input.required<TipoCartao>();
  readonly tamanho = input<'pequeno' | 'medio' | 'grande'>('pequeno');
  protected readonly rotulo = computed(() => rotuloCartao(this.tipo()));
}

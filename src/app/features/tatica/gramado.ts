import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * O gramado com as linhas do campo, ataque para cima. Quem usa põe os jogadores dentro, com posição
 * absoluta em porcentagem. Cor fixa: não segue o tema do clube. Define `--tamanho-jogador`, que
 * acompanha a largura do campo.
 */
@Component({
  selector: 'app-gramado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="campo" role="group" [attr.aria-label]="rotulo()">
      <svg class="linhas" viewBox="0 0 68 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x="2" y="2" width="64" height="96" />
        <line x1="2" y1="50" x2="66" y2="50" />
        <circle cx="34" cy="50" r="8.5" />
        <rect x="15" y="2" width="38" height="15" />
        <rect x="25" y="2" width="18" height="5.5" />
        <rect x="15" y="83" width="38" height="15" />
        <rect x="25" y="92.5" width="18" height="5.5" />
      </svg>
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .campo {
      position: relative;
      aspect-ratio: 68 / 100;
      overflow: hidden;
      background: repeating-linear-gradient(
        to bottom,
        #2f6b45 0,
        #2f6b45 10%,
        #2a6340 10%,
        #2a6340 20%
      );
      border-radius: 14px;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 15%);
      --tamanho-jogador: clamp(2.4rem, 11cqi, 3.4rem);
    }
    :host(.compacto) .campo {
      --tamanho-jogador: clamp(1.9rem, 10cqi, 2.6rem);
    }
    /* Dois campos lado a lado no celular. */
    @container (width < 13rem) {
      :host(.compacto) .campo {
        --tamanho-jogador: 1.375rem;
      }
    }
    .linhas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      fill: none;
      stroke: rgb(255 255 255 / 55%);
      stroke-width: 0.35;
    }
  `,
  host: { '[class.compacto]': 'compacto()' },
})
export class Gramado {
  readonly rotulo = input('Campo tático, ataque para cima');
  readonly compacto = input(false);
}

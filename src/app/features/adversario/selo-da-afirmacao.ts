import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatMenu, MatMenuTrigger } from '@angular/material/menu';
import { Icone } from '../../compartilhado/icone';
import { FonteDaAfirmacao, GRUPO_DO_SELO, SeloDaAfirmacao } from './relatorio-modelo';

/**
 * Selo de confiança de uma afirmação do relatório (T028). Clicar mostra de onde ela veio: os fatos (com
 * fonte, data e link para a URL pública), as partidas e os atletas do clube. Apresentação pura.
 */
@Component({
  selector: 'app-selo-da-afirmacao',
  imports: [Icone, MatMenu, MatMenuTrigger],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="selo {{ grupo() }}"
      [matMenuTriggerFor]="origem"
      [attr.aria-label]="rotulo() + '. Ver de onde veio'"
    >
      <app-icone [nome]="selo() === 'CONFIRMADO_OFICIAL' ? 'verificado' : 'fonte'" />
      <span>{{ rotulo() }}</span>
    </button>
    <mat-menu #origem="matMenu" class="menu-de-fontes" xPosition="before">
      <div
        class="fontes"
        tabindex="-1"
        (click)="$event.stopPropagation()"
        (keydown.enter)="$event.stopPropagation()"
      >
        <p class="titulo">De onde veio</p>
        @for (f of fontes(); track f.chave) {
          <div class="fonte">
            <strong>{{ f.titulo }}</strong>
            <span>{{ f.detalhe }}</span>
            @if (f.rotuloDoSelo) {
              <span class="hoje">Selo hoje: {{ f.rotuloDoSelo }}</span>
            }
            @if (f.url) {
              <a [href]="f.url" target="_blank" rel="noopener noreferrer"
                >Abrir a fonte <app-icone nome="direita"
              /></a>
            }
          </div>
        } @empty {
          <p class="vazio">As fontes desta afirmação não estão mais disponíveis.</p>
        }
      </div>
    </mat-menu>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .selo {
      display: inline-flex;
      gap: 0.35rem;
      align-items: center;
      padding: 0.15rem 0.6rem 0.15rem 0.45rem;
      font: inherit;
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1.4;
      white-space: nowrap;
      cursor: pointer;
      border: 0;
      border-radius: 999px;
    }
    .selo:focus-visible {
      outline: 2px solid var(--gf-destaque);
      outline-offset: 2px;
    }
    app-icone {
      flex: none;
      width: 0.875rem;
      height: 0.875rem;
    }
    .bom {
      color: var(--status-bom);
      background: var(--status-bom-fundo);
    }
    .neutro {
      color: var(--status-neutro);
      background: var(--status-neutro-fundo);
    }
    .atencao {
      color: var(--status-atencao);
      background: var(--status-atencao-fundo);
    }
    .fontes {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
    }
    .titulo {
      margin: 0;
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--gf-tinta-suave);
    }
    .fonte {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      font-size: 0.8125rem;
      line-height: 1.35;
    }
    .fonte + .fonte {
      padding-top: 0.75rem;
      border-top: 1px solid var(--gf-borda);
    }
    .fonte span {
      color: var(--gf-tinta-suave);
    }
    .fonte .hoje {
      font-size: 0.75rem;
    }
    .fonte a {
      display: inline-flex;
      gap: 0.25rem;
      align-items: center;
      margin-top: 0.15rem;
      font-weight: 600;
      color: var(--gf-destaque);
    }
    .fonte a app-icone {
      width: 0.75rem;
      height: 0.75rem;
    }
    .vazio {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
    }
  `,
})
export class SeloDaAfirmacaoComponente {
  readonly selo = input.required<SeloDaAfirmacao>();
  readonly rotulo = input.required<string>();
  readonly fontes = input.required<readonly FonteDaAfirmacao[]>();

  protected readonly grupo = computed(() => GRUPO_DO_SELO[this.selo()]);
}

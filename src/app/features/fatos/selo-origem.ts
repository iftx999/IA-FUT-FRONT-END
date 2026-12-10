import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrigemDeDadoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { GRUPO_CONFIANCA, ROTULO_CONFIANCA, descricaoDaOrigem } from './rotulos';

/**
 * Selo de origem de um dado externo (T014): confiança e fonte. Apresentação pura; nunca mostra URL.
 * `compacto` mostra só a confiança (a fonte fica na dica e no rótulo acessível).
 */
@Component({
  selector: 'app-selo-origem',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="selo {{ grupo() }}"
      [attr.title]="descricao()"
      [attr.aria-label]="descricao()"
      role="img"
    >
      <app-icone [nome]="origem().confianca === 'OFICIAL' ? 'verificado' : 'fonte'" />
      <span class="confianca">{{ rotulo() }}</span>
      @if (!compacto()) {
        <span class="fonte">{{ origem().fonte }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      min-width: 0;
    }
    .selo {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      min-width: 0;
      padding: 0.15rem 0.6rem 0.15rem 0.45rem;
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1.4;
      white-space: nowrap;
      border-radius: 999px;
    }
    app-icone {
      flex: none;
      width: 0.875rem;
      height: 0.875rem;
    }
    .fonte {
      overflow: hidden;
      font-weight: 500;
      text-overflow: ellipsis;
      opacity: 0.85;
    }
    .fonte::before {
      content: '·';
      margin-right: 0.35rem;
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
  `,
})
export class SeloOrigem {
  readonly origem = input.required<OrigemDeDadoResposta>();
  readonly compacto = input(false);

  protected readonly grupo = computed(() => GRUPO_CONFIANCA[this.origem().confianca]);
  protected readonly rotulo = computed(() => ROTULO_CONFIANCA[this.origem().confianca]);
  protected readonly descricao = computed(() => descricaoDaOrigem(this.origem()));
}

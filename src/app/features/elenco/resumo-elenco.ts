import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AtletaResposta } from '../../api/models';
import { GrupoDeStatus, status } from './rotulos';

/** Cartões de resumo do elenco ativo: total e contagem por grupo de status. Apresentação pura. */
@Component({
  selector: 'app-resumo-elenco',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="resumo" aria-label="Resumo do elenco">
      <div class="painel kpi">
        <span>Atletas ativos</span>
        <strong>{{ total() ?? '–' }}</strong>
      </div>
      @for (c of cartoes; track c.grupo) {
        <div class="painel kpi">
          <span><i class="ponto {{ c.grupo }}"></i>{{ c.rotulo }}</span>
          <strong>{{ contagem()?.[c.grupo] ?? '–' }}</strong>
        </div>
      }
    </section>
  `,
  styles: `
    .resumo {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
      margin-bottom: 1.25rem;
    }
    .kpi {
      padding: 1rem 1.125rem;
    }
    .kpi span {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
    }
    .kpi strong {
      display: block;
      margin-top: 0.375rem;
      font-family: var(--gf-fonte-titulo);
      font-size: 2.125rem;
      line-height: 1.1;
    }
    .ponto {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
    }
    .bom {
      background: var(--status-bom);
    }
    .atencao {
      background: #d99a00;
    }
    .critico {
      background: var(--status-critico);
    }
    @media (max-width: 40rem) {
      .resumo {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.625rem;
      }
      .kpi:first-child {
        display: none;
      }
      .kpi {
        padding: 0.75rem;
      }
      .kpi strong {
        font-size: 1.75rem;
      }
    }
  `,
})
export class ResumoElenco {
  /** Atletas ativos (até o tamanho máximo de página da API). Nulo enquanto carrega. */
  readonly atletas = input<readonly AtletaResposta[] | null>(null);
  /** Total de ativos informado pela API. */
  readonly total = input<number | null>(null);

  protected readonly cartoes: readonly { grupo: GrupoDeStatus; rotulo: string }[] = [
    { grupo: 'bom', rotulo: 'Aptos' },
    { grupo: 'atencao', rotulo: 'Em atenção' },
    { grupo: 'critico', rotulo: 'Indisponíveis' },
  ];

  protected readonly contagem = computed(() => {
    const lista = this.atletas();
    if (!lista) {
      return null;
    }
    const c: Record<GrupoDeStatus, number> = { bom: 0, atencao: 0, critico: 0 };
    lista.forEach((a) => c[status(a.status).grupo]++);
    return c;
  });
}

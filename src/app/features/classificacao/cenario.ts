import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { explicarCenarioDaTabela } from '../../api/fn/classificacao/explicar-cenario-da-tabela';
import { obterCenarioDaTabela } from '../../api/fn/classificacao/obter-cenario-da-tabela';
import {
  CenarioDaTabelaResposta,
  ExplicacaoDoCenarioResposta,
  MetaDaTabelaResposta,
  PassoDoCenarioResposta,
  PosicaoFinalResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { corCss } from './rotulos';

type Situacao = MetaDaTabelaResposta['situacao'];

const ROTULO: Record<Situacao, string> = {
  GARANTIDO: 'Já garantido',
  POSSIVEL: 'Ainda possível',
  IMPOSSIVEL: 'Já impossível',
  INDEFINIDO: 'Sem conclusão',
};

const METODO: Record<PosicaoFinalResposta['metodo'], string> = {
  ENUMERACAO: 'Todos os resultados que mudam a posição foram testados.',
  BUSCA: 'A busca descartou só os resultados que não mudam a posição.',
  BUSCA_INTERROMPIDA:
    'A busca parou no limite de passos. O que ficou sem prova aparece como "sem conclusão".',
};

/**
 * Cenário do clube na tabela (T033): onde ainda pode terminar, a situação de cada zona e o que muda com os
 * próximos jogos. Só certezas matemáticas, sem probabilidade. A explicação do LLM só sai a pedido.
 */
@Component({
  selector: 'app-cenario-da-tabela',
  imports: [Icone, MatButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cenario.html',
  styleUrl: './cenario.scss',
})
export class CenarioDaTabela {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  protected readonly podeExplicar = inject(Sessao).temPerfil([
    'GESTOR',
    'COMISSAO_TECNICA',
    'ANALISTA',
  ]);

  readonly competicaoId = input.required<string>();
  readonly podeEditar = input(false);

  protected readonly rotulo = ROTULO;
  protected readonly corCss = corCss;
  protected readonly cenario = signal<CenarioDaTabelaResposta | null>(null);
  protected readonly explicacao = signal<ExplicacaoDoCenarioResposta | null>(null);
  protected readonly explicando = signal(false);
  protected readonly erro = signal(false);
  protected readonly erroDaExplicacao = signal<string | null>(null);
  /** O usuário afirmou que o calendário está completo, mesmo fora do formato de turnos. */
  protected readonly conferido = signal(false);

  protected readonly calculo = computed(() => {
    const c = this.cenario();
    return c && !c.motivo ? c.calculo : null;
  });
  protected readonly metodo = computed(() => {
    const c = this.calculo();
    return c ? METODO[c.posicaoFinal.metodo] : '';
  });

  constructor() {
    effect(() => {
      this.competicaoId();
      untracked(() => {
        this.conferido.set(false);
        this.carregar();
      });
    });
  }

  protected confirmarCalendario(): void {
    this.conferido.set(true);
    this.carregar();
  }

  protected explicar(): void {
    this.explicando.set(true);
    this.erroDaExplicacao.set(null);
    const competicaoId = this.competicaoId();
    explicarCenarioDaTabela(this.http, this.raiz, {
      competicaoId,
      calendarioConferido: this.conferido(),
    }).subscribe({
      next: (r) => {
        this.explicando.set(false);
        if (competicaoId === this.competicaoId()) this.explicacao.set(r.body);
      },
      error: (e: HttpErrorResponse) => {
        this.explicando.set(false);
        this.erroDaExplicacao.set(
          e.status === 502
            ? 'O texto gerado não bateu com o cálculo e foi descartado. Tente de novo.'
            : 'A explicação está indisponível agora. O cálculo acima continua valendo.',
        );
      },
    });
  }

  protected nomeDaMeta(m: MetaDaTabelaResposta): string {
    return m.tipo === 'EVITAR' ? `Fora da zona ${m.zona.nome}` : m.zona.nome;
  }

  protected posicao(p: PosicaoFinalResposta): string {
    return p.melhor === p.pior ? `${p.melhor}º` : `${p.melhor}º a ${p.pior}º`;
  }

  protected seAcontecer(p: PassoDoCenarioResposta): string {
    const verbo = { VITORIA: 'Vencer', EMPATE: 'Empatar', DERROTA: 'Perder' }[p.resultados[0]];
    return p.resultados.length === 1 ? verbo : `${verbo} os dois próximos`;
  }

  protected pontosDaMeta(m: MetaDaTabelaResposta): string[] {
    if (m.situacao === 'GARANTIDO' || m.situacao === 'IMPOSSIVEL') return [];
    const frases = [
      m.garantemAPartirDe === null
        ? 'Depende também dos outros times'
        : `Garante com ${m.garantemAPartirDe} pontos`,
    ];
    if (m.semChanceAbaixoDe !== null) {
      frases.push(`Impossível com menos de ${m.semChanceAbaixoDe}`);
    }
    return frases;
  }

  private carregar(): void {
    const competicaoId = this.competicaoId();
    this.cenario.set(null);
    this.explicacao.set(null);
    this.erroDaExplicacao.set(null);
    this.erro.set(false);
    obterCenarioDaTabela(this.http, this.raiz, {
      competicaoId,
      calendarioConferido: this.conferido(),
    }).subscribe({
      next: (r) => {
        if (competicaoId === this.competicaoId()) this.cenario.set(r.body);
      },
      error: () => this.erro.set(true),
    });
  }
}

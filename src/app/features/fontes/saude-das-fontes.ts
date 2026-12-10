import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarDivergenciasDeTabela } from '../../api/fn/classificacao/listar-divergencias-de-tabela';
import { listarNomesEmRevisao } from '../../api/fn/importacao/listar-nomes-em-revisao';
import { listarColetas } from '../../api/fn/ingestao/listar-coletas';
import { definirSituacaoDaFonte } from '../../api/fn/painel-de-fontes/definir-situacao-da-fonte';
import { listarAcoesNaColeta } from '../../api/fn/painel-de-fontes/listar-acoes-na-coleta';
import { listarConflitosEmRevisao } from '../../api/fn/painel-de-fontes/listar-conflitos-em-revisao';
import { listarSaudeDasFontes } from '../../api/fn/painel-de-fontes/listar-saude-das-fontes';
import { reexecutarColeta } from '../../api/fn/painel-de-fontes/reexecutar-coleta';
import { resolverConflito } from '../../api/fn/painel-de-fontes/resolver-conflito';
import {
  AcaoNaColetaResposta,
  ColetaResposta,
  ConflitoEmRevisaoResposta,
  DivergenciaDeTabelaResposta,
  NomeEmRevisaoResposta,
  SaudeDaFonteResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ROTULO_TIPO_DE_FONTE, momento } from '../fatos/rotulos';
import { quando } from '../notificacoes/rotulos';
import {
  GRUPO_STATUS,
  ROTULO_ACAO,
  ROTULO_STATUS,
  antecedencia,
  daquiA,
  duracao,
  plural,
  porcentagem,
  volume,
} from './rotulos';

type Aba = 'CONFLITOS' | 'TABELA' | 'NOMES';

/**
 * Painel de saúde das fontes (T019): estado de cada fonte, o que espera revisão (conflitos e nomes) e o
 * histórico das ações. ANALISTA e GESTOR.
 */
@Component({
  selector: 'app-saude-das-fontes',
  imports: [MatButton, MatButtonToggleGroup, MatButtonToggle, RouterLink, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './saude-das-fontes.html',
  styleUrl: './saude-das-fontes.scss',
})
export default class SaudeDasFontes implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  /** Releitura depois de "Coletar de novo"; cancelada se a tela fechar antes. */
  private releitura: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.releitura));
  }

  protected readonly fontes = signal<SaudeDaFonteResposta[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly conflitos = signal<ConflitoEmRevisaoResposta[]>([]);
  protected readonly totalConflitos = signal(0);
  protected readonly nomes = signal<NomeEmRevisaoResposta[]>([]);
  protected readonly totalNomes = signal(0);
  protected readonly historico = signal<AcaoNaColetaResposta[]>([]);
  protected readonly divergencias = signal<DivergenciaDeTabelaResposta[]>([]);
  protected readonly totalDivergencias = signal(0);
  /** Aba escolhida pelo usuário; sem escolha, abre na primeira com itens. */
  private readonly abaEscolhida = signal<Aba | null>(null);
  protected readonly aba = computed<Aba>(() => {
    const escolhida = this.abaEscolhida();
    if (escolhida) return escolhida;
    if (this.totalConflitos() > 0) return 'CONFLITOS';
    return this.totalDivergencias() > 0 ? 'TABELA' : 'NOMES';
  });
  protected readonly ocupado = signal<string | null>(null);
  /** Fonte com a lista de coletas aberta e as coletas dela. */
  protected readonly abertas = signal<string | null>(null);
  protected readonly coletas = signal<ColetaResposta[] | null>(null);

  protected readonly resumo = computed(() => {
    const lista = this.fontes() ?? [];
    return {
      ativas: lista.filter((f) => f.status === 'ATIVA').length,
      comFalha: lista.filter((f) => f.status === 'COM_FALHA').length,
      pausadas: lista.filter((f) => f.status === 'DESATIVADA').length,
    };
  });
  protected readonly paraRevisar = computed(
    () => this.totalConflitos() + this.totalDivergencias() + this.totalNomes(),
  );

  protected readonly rotuloStatus = ROTULO_STATUS;
  protected readonly grupoStatus = GRUPO_STATUS;
  protected readonly rotuloAcao = ROTULO_ACAO;
  protected readonly rotuloTipo = ROTULO_TIPO_DE_FONTE;
  protected readonly plural = plural;
  protected readonly porcentagem = porcentagem;
  protected readonly duracao = duracao;
  protected readonly volume = volume;
  protected readonly daquiA = daquiA;
  protected readonly quando = quando;
  protected readonly momento = momento;
  protected readonly antecedencia = antecedencia;

  ngOnInit(): void {
    this.carregarFontes();
    this.carregarRevisao();
    this.carregarHistorico();
  }

  protected mudarAba(aba: Aba): void {
    this.abaEscolhida.set(aba);
  }

  /** "3º · 40 pts · 18 j" ou "fora da tabela". */
  protected lado(posicao: number | null, pontos: number | null, jogos: number | null): string {
    return posicao === null ? 'fora da tabela' : `${posicao}º · ${pontos} pts · ${jogos} j`;
  }

  protected alternar(f: SaudeDaFonteResposta): void {
    const ativa = f.status === 'DESATIVADA';
    this.ocupado.set(f.id);
    definirSituacaoDaFonte(this.http, this.raiz, { id: f.id, body: { ativa } }).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.avisar(ativa ? `${f.nome} voltou a coletar.` : `${f.nome} pausada.`);
        this.carregarFontes();
        this.carregarHistorico();
      },
      error: () => {
        this.ocupado.set(null);
        this.avisar(`Não foi possível mudar a situação de ${f.nome}.`);
      },
    });
  }

  protected verColetas(f: SaudeDaFonteResposta): void {
    if (this.abertas() === f.id) {
      this.abertas.set(null);
      return;
    }
    this.abertas.set(f.id);
    this.coletas.set(null);
    listarColetas(this.http, this.raiz, { fonteId: f.id, tamanho: 5 }).subscribe({
      next: (r) => {
        if (this.abertas() === f.id) this.coletas.set(r.body.itens);
      },
      error: () => this.coletas.set([]),
    });
  }

  protected reexecutar(f: SaudeDaFonteResposta, c: ColetaResposta): void {
    this.ocupado.set(c.id);
    reexecutarColeta(this.http, this.raiz, { id: c.id }).subscribe({
      next: (r) => {
        this.ocupado.set(null);
        this.coletas.update((l) => [r.body, ...(l ?? [])].slice(0, 5));
        this.avisar('Coleta pedida. O resultado aparece em instantes.');
        this.carregarHistorico();
        clearTimeout(this.releitura);
        this.releitura = setTimeout(() => {
          this.carregarFontes();
          if (this.abertas() === f.id) {
            listarColetas(this.http, this.raiz, { fonteId: f.id, tamanho: 5 }).subscribe({
              next: (x) => this.coletas.set(x.body.itens),
            });
          }
        }, 2500);
      },
      error: (e: { status?: number; error?: { detail?: string } }) => {
        this.ocupado.set(null);
        this.avisar(
          e.status === 409 && e.error?.detail
            ? e.error.detail
            : 'Não foi possível coletar de novo.',
        );
      },
    });
  }

  protected resolver(c: ConflitoEmRevisaoResposta, fonte: string): void {
    // Quem está resolvendo continua na aba, mesmo quando ela esvazia.
    this.abaEscolhida.set(this.aba());
    this.ocupado.set(c.id);
    resolverConflito(this.http, this.raiz, { id: c.id, body: { fonte } }).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.conflitos.update((l) => l.filter((x) => x.id !== c.id));
        this.totalConflitos.update((n) => Math.max(0, n - 1));
        this.carregarHistorico();
      },
      error: () => {
        this.ocupado.set(null);
        this.avisar('Não foi possível resolver o conflito.');
      },
    });
  }

  private carregarFontes(): void {
    this.erro.set(false);
    listarSaudeDasFontes(this.http, this.raiz).subscribe({
      next: (r) => this.fontes.set(r.body),
      error: () => this.erro.set(true),
    });
  }

  private carregarRevisao(): void {
    listarConflitosEmRevisao(this.http, this.raiz, { tamanho: 20 }).subscribe({
      next: (r) => {
        this.conflitos.set(r.body.itens);
        this.totalConflitos.set(r.body.totalItens);
      },
    });
    listarDivergenciasDeTabela(this.http, this.raiz, { tamanho: 10 }).subscribe({
      next: (r) => {
        this.divergencias.set(r.body.itens);
        this.totalDivergencias.set(r.body.totalItens);
      },
    });
    listarNomesEmRevisao(this.http, this.raiz, { tamanho: 5 }).subscribe({
      next: (r) => {
        this.nomes.set(r.body.itens);
        this.totalNomes.set(r.body.totalItens);
      },
    });
  }

  private carregarHistorico(): void {
    listarAcoesNaColeta(this.http, this.raiz, { tamanho: 15 }).subscribe({
      next: (r) => this.historico.set(r.body.itens),
    });
  }

  private avisar(texto: string): void {
    this.avisos.open(texto, 'Fechar', { duration: 5000 });
  }
}

import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarCompeticoes } from '../../api/fn/calendario/listar-competicoes';
import { obterChaves } from '../../api/fn/classificacao/obter-chaves';
import { obterClassificacao } from '../../api/fn/classificacao/obter-classificacao';
import { resumoDisciplinar } from '../../api/fn/disciplina/resumo-disciplinar';
import {
  ChavesResposta,
  ClassificacaoResposta,
  CompeticaoResposta,
  LinhaDaClassificacaoResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { EDITORES_DO_CALENDARIO } from '../calendario/calendario';
import { EscudoTime } from '../calendario/escudo-time';
import { dataPorExtenso } from '../calendario/datas';
import { CenarioDaTabela } from './cenario';
import {
  LETRA_DO_RESULTADO,
  MANDOS,
  Mando,
  ROTULO_DO_RESULTADO,
  corCss,
  faixa,
  zonaDa,
} from './rotulos';

/**
 * Tabela do campeonato calculada dos resultados gravados (pontos corridos) ou as chaves
 * (mata-mata), com zonas, destaque do clube e do próximo adversário e filtros.
 */
@Component({
  selector: 'app-classificacao',
  imports: [
    RouterLink,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatTooltip,
    Icone,
    EscudoTime,
    CenarioDaTabela,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './classificacao.html',
  styleUrl: './classificacao.scss',
})
export default class Classificacao implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DO_CALENDARIO);

  protected readonly mandos = MANDOS;
  protected readonly letra = LETRA_DO_RESULTADO;
  protected readonly rotuloResultado = ROTULO_DO_RESULTADO;
  protected readonly corCss = corCss;
  protected readonly faixa = faixa;
  protected readonly dataPorExtenso = dataPorExtenso;

  protected readonly competicoes = signal<CompeticaoResposta[] | null>(null);
  protected readonly competicaoId = signal<string | null>(null);
  protected readonly mando = signal<Mando>('GERAL');
  protected readonly ateRodada = signal<number | null>(null);
  protected readonly tabela = signal<ClassificacaoResposta | null>(null);
  protected readonly chaves = signal<ChavesResposta | null>(null);
  protected readonly pendurados = signal<string[]>([]);
  protected readonly erro = signal(false);

  protected readonly competicao = computed(
    () => this.competicoes()?.find((c) => c.id === this.competicaoId()) ?? null,
  );
  protected readonly criterios = computed(
    () =>
      this.tabela()
        ?.criterios.map((c) => c.rotulo)
        .join(' › ') ?? '',
  );

  ngOnInit(): void {
    const consulta = this.rota.snapshot.queryParamMap;
    const mando = consulta.get('mando');
    if (mando === 'MANDANTE' || mando === 'VISITANTE') this.mando.set(mando);
    const rodada = Number(consulta.get('rodada'));
    if (rodada > 0) this.ateRodada.set(rodada);
    listarCompeticoes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => {
        const lista = r.body.itens;
        this.competicoes.set(lista);
        const pedida = consulta.get('competicao');
        const inicial =
          lista.find((c) => c.id === pedida) ??
          lista.find((c) => c.tipo === 'PONTOS_CORRIDOS') ??
          lista[0];
        if (inicial) this.escolherCompeticao(inicial.id, false);
      },
      error: () => this.erro.set(true),
    });
  }

  protected escolherCompeticao(id: string, limparFiltros = true): void {
    this.competicaoId.set(id);
    if (limparFiltros) {
      this.mando.set('GERAL');
      this.ateRodada.set(null);
    }
    this.pendurados.set([]);
    this.carregar();
    resumoDisciplinar(this.http, this.raiz, { competicaoId: id, tamanho: 100 }).subscribe({
      next: (r) =>
        this.pendurados.set(
          r.body.itens.filter((s) => s.estado === 'PENDURADO').map((s) => s.atleta.nome),
        ),
      error: () => this.pendurados.set([]),
    });
  }

  protected mudarMando(mando: Mando): void {
    this.mando.set(mando);
    this.carregar();
  }

  protected mudarRodada(rodada: number | null): void {
    this.ateRodada.set(rodada);
    this.carregar();
  }

  protected ehDoClube(l: LinhaDaClassificacaoResposta): boolean {
    return l.time.id === this.tabela()?.timeDoClubeId;
  }

  protected ehProximo(l: LinhaDaClassificacaoResposta): boolean {
    return l.time.id === this.tabela()?.proximoAdversarioId;
  }

  protected corDaLinha(posicao: number): string | null {
    const zona = zonaDa(posicao, this.tabela()?.zonas ?? []);
    return zona ? corCss(zona.cor) : null;
  }

  protected nomeDaZona(posicao: number): string | null {
    return zonaDa(posicao, this.tabela()?.zonas ?? [])?.nome ?? null;
  }

  private carregar(): void {
    const competicao = this.competicao();
    if (!competicao) return;
    this.erro.set(false);
    this.tabela.set(null);
    this.chaves.set(null);
    void this.router.navigate([], {
      relativeTo: this.rota,
      replaceUrl: true,
      queryParams: {
        competicao: competicao.id,
        mando: this.mando() === 'GERAL' ? null : this.mando(),
        rodada: this.ateRodada(),
      },
    });
    if (competicao.tipo === 'MATA_MATA') {
      obterChaves(this.http, this.raiz, { competicaoId: competicao.id }).subscribe({
        next: (r) => this.chaves.set(r.body),
        error: () => this.erro.set(true),
      });
      return;
    }
    obterClassificacao(this.http, this.raiz, {
      competicaoId: competicao.id,
      mando: this.mando(),
      ateRodada: this.ateRodada() ?? undefined,
    }).subscribe({
      next: (r) => this.tabela.set(r.body),
      error: () => this.erro.set(true),
    });
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { compararRelatorios } from '../../api/fn/adversario/comparar-relatorios';
import { descartarSugestao } from '../../api/fn/adversario/descartar-sugestao';
import { gerarRelatorioDoAdversario } from '../../api/fn/adversario/gerar-relatorio-do-adversario';
import { listarRelatoriosDoAdversario } from '../../api/fn/adversario/listar-relatorios-do-adversario';
import { listarSugestoesDescartadas } from '../../api/fn/adversario/listar-sugestoes-descartadas';
import { obterFontesDoRelatorio } from '../../api/fn/adversario/obter-fontes-do-relatorio';
import { obterRelatorioDoAdversario } from '../../api/fn/adversario/obter-relatorio-do-adversario';
import { restaurarSugestao } from '../../api/fn/adversario/restaurar-sugestao';
import { obterPartida } from '../../api/fn/calendario/obter-partida';
import {
  AfirmacaoResposta,
  ComparacaoDeRelatoriosResposta,
  DescarteResposta,
  FontesDoRelatorioResposta,
  PartidaResposta,
  VersaoDoRelatorioResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { telaExplicaO403 } from '../../core/auth/interceptor';
import { Sessao } from '../../core/auth/sessao';
import { dataPorExtenso } from '../calendario/datas';
import { rotuloRodada } from '../calendario/rotulos';
import { Cruzamento } from './cruzamento';
import {
  FonteDaAfirmacao,
  LEGENDA_DOS_SELOS,
  MotivoDoDescarte,
  ROTULO_DA_MUDANCA,
  ROTULO_DO_SELO,
  Relatorio,
  Sugestao,
  GRUPO_DO_SELO,
  fontesDaAfirmacao,
  indiceDasFontes,
  itensPorId,
  mudancaDaAfirmacao,
  mudancasPorSecao,
  numerarFontes,
  semDadoNovo,
  tipoDaSugestao,
} from './relatorio-modelo';
import { DESCARTAM_SUGESTAO, LEITORES_DO_DOSSIE } from './rotulos';
import { SeloDaAfirmacaoComponente } from './selo-da-afirmacao';

/** Tamanho da lista de versões no seletor. As mais antigas seguem guardadas no back-end. */
const VERSOES_NO_SELETOR = 50;

/**
 * Relatório do adversário de uma partida (T028): seções com selo e fonte em cada afirmação, "sem dado"
 * do sistema, histórico de versões, o que mudou e exportação em PDF (impressão do navegador, com as
 * fontes numeradas no fim). Rota /calendario/partidas/:id/relatorio, com ?versao= para abrir uma versão.
 */
@Component({
  selector: 'app-relatorio-do-adversario',
  imports: [
    Cruzamento,
    Icone,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatFormField,
    MatLabel,
    MatOption,
    MatSelect,
    RouterLink,
    SeloDaAfirmacaoComponente,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './relatorio.html',
  styleUrl: './relatorio.scss',
})
export default class RelatorioDoAdversario implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly router = inject(Router);

  /** Id da partida, da rota. */
  readonly id = input.required<string>();
  /** Versão a abrir (o link da notificação traz); sem ela, a mais nova. */
  readonly versao = input<string | undefined>();

  protected readonly podeGerar = inject(Sessao).temPerfil([...LEITORES_DO_DOSSIE]);
  protected readonly podeDescartar = inject(Sessao).temPerfil([...DESCARTAM_SUGESTAO]);
  protected readonly legenda = LEGENDA_DOS_SELOS;
  protected readonly grupoDoSelo = GRUPO_DO_SELO;
  protected readonly rotuloDaMudanca = ROTULO_DA_MUDANCA;
  protected readonly rotuloDoSelo = ROTULO_DO_SELO;
  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly rotuloRodada = rotuloRodada;

  protected readonly partida = signal<PartidaResposta | null>(null);
  protected readonly versoes = signal<VersaoDoRelatorioResposta[]>([]);
  protected readonly relatorio = signal<Relatorio | null>(null);
  protected readonly fontes = signal<FontesDoRelatorioResposta | null>(null);
  protected readonly comparacao = signal<ComparacaoDeRelatoriosResposta | null>(null);
  protected readonly descartes = signal<DescarteResposta[]>([]);
  protected readonly comparando = signal(false);
  protected readonly carregando = signal(true);
  protected readonly gerando = signal(false);
  protected readonly erro = signal<string | null>(null);

  private readonly itens = computed(() => {
    const r = this.relatorio();
    return r ? itensPorId(r) : new Map();
  });
  private readonly indice = computed(() => indiceDasFontes(this.fontes()));
  /** Fontes numeradas na ordem do relatório: notas no PDF. */
  protected readonly notas = computed(() => {
    const r = this.relatorio();
    if (!r) return { lista: [], numero: new Map<string, number>() };
    // Sugestão descartada não sai no PDF: a fonte que só ela cita também não.
    const descartadas = new Set(this.descartes().map((d) => d.afirmacao));
    const secoes = r.secoes.map((s) =>
      s.codigo === 'CRUZAMENTO'
        ? { ...s, afirmacoes: s.afirmacoes.filter((_, i) => !descartadas.has(i)) }
        : s,
    );
    return numerarFontes({ ...r, secoes }, this.indice());
  });
  protected readonly mudancas = computed(() =>
    this.comparando() ? (this.comparacao()?.mudancas ?? []) : [],
  );
  protected readonly mudancasAgrupadas = computed(() => {
    const r = this.relatorio();
    return r ? mudancasPorSecao(r, this.mudancas()) : [];
  });
  /** Sugestões do cruzamento com o seu time, com o descarte da comissão (T030). */
  protected readonly sugestoes = computed<Sugestao[]>(() => {
    const secao = this.relatorio()?.secoes.find((s) => s.codigo === 'CRUZAMENTO');
    const descartes = new Map(this.descartes().map((d) => [d.afirmacao, d]));
    return (secao?.afirmacoes ?? []).map((a, posicao) => ({
      posicao,
      afirmacao: a,
      tipo: tipoDaSugestao(a, this.itens()),
      fontes: this.fontesDe(a),
      notas: this.numerosDe(a),
      mudanca: this.mudancaDe(a),
      descarte: descartes.get(posicao) ?? null,
    }));
  });
  protected readonly totais = computed(() => {
    const r = this.relatorio();
    if (!r) return { afirmacoes: 0, semDado: 0 };
    return {
      afirmacoes: r.secoes.reduce((n, s) => n + s.afirmacoes.length, 0),
      semDado: r.secoes.reduce((n, s) => n + s.semDado.length, 0),
    };
  });

  ngOnInit(): void {
    obterPartida(this.http, this.raiz, { id: this.id() }).subscribe({
      next: (r) => this.partida.set(r.body),
      error: () => this.partida.set(null),
    });
    this.carregarVersoes(this.versao() ?? null);
  }

  protected fontesDe(a: AfirmacaoResposta): FonteDaAfirmacao[] {
    return fontesDaAfirmacao(a, this.itens(), this.indice());
  }

  protected numerosDe(a: AfirmacaoResposta): string {
    const numero = this.notas().numero;
    return this.fontesDe(a)
      .map((f) => numero.get(f.chave))
      .filter((n): n is number => n !== undefined)
      .join(', ');
  }

  protected mudancaDe(a: AfirmacaoResposta) {
    return mudancaDaAfirmacao(a, this.itens(), this.mudancas());
  }

  protected semDadoNovo(texto: string): boolean {
    return semDadoNovo(texto, this.mudancas());
  }

  protected descartar(posicao: number, motivo: MotivoDoDescarte): void {
    const id = this.relatorio()?.id;
    if (!id) return;
    descartarSugestao(this.http, this.raiz, { id, afirmacao: posicao, body: { motivo } }).subscribe(
      {
        next: (r) => {
          this.atualizarDescartes(id, r.body.descartes);
          this.avisos
            .open('Sugestão descartada.', 'Desfazer', { duration: 6000 })
            .onAction()
            .subscribe(() => this.restaurar(posicao));
        },
        error: () => this.avisos.open('Não foi possível descartar.', 'Fechar', { duration: 5000 }),
      },
    );
  }

  protected restaurar(posicao: number): void {
    const id = this.relatorio()?.id;
    if (!id) return;
    restaurarSugestao(this.http, this.raiz, { id, afirmacao: posicao }).subscribe({
      next: (r) => this.atualizarDescartes(id, r.body.descartes),
      error: () => this.avisos.open('Não foi possível desfazer.', 'Fechar', { duration: 5000 }),
    });
  }

  /** Resposta de uma versão que não está mais na tela não conta. */
  private atualizarDescartes(id: string, descartes: DescarteResposta[]): void {
    if (this.relatorio()?.id === id) this.descartes.set(descartes);
  }

  protected escolherVersao(id: string): void {
    if (id === this.relatorio()?.id) return;
    this.abrir(id);
    void this.router.navigate([], { queryParams: { versao: id }, replaceUrl: true });
  }

  protected alternarComparacao(ligar: boolean): void {
    this.comparando.set(ligar);
  }

  protected exportar(): void {
    // O navegador gera o PDF ("Salvar como PDF"); a folha de impressão mostra selos e fontes numeradas.
    window.print();
  }

  protected gerar(): void {
    this.gerando.set(true);
    gerarRelatorioDoAdversario(this.http, this.raiz, { partidaId: this.id() }).subscribe({
      next: (r) => {
        this.gerando.set(false);
        this.avisos.open(`Versão ${r.body.versao} gerada com os dados de agora.`, 'Fechar', {
          duration: 4000,
        });
        this.carregarVersoes(r.body.id);
      },
      error: (e: HttpErrorResponse) => {
        this.gerando.set(false);
        const mensagem =
          e.status === 502
            ? 'O texto da IA não passou na validação. Nada foi publicado; tente de novo.'
            : e.status === 503
              ? 'O serviço de IA está fora do ar. Tente de novo em alguns minutos.'
              : 'Não foi possível gerar o relatório. Tente de novo.';
        this.avisos.open(mensagem, 'Fechar', { duration: 6000 });
      },
    });
  }

  private carregarVersoes(abrirId: string | null): void {
    listarRelatoriosDoAdversario(
      this.http,
      this.raiz,
      { partidaId: this.id(), tamanho: VERSOES_NO_SELETOR },
      telaExplicaO403(),
    ).subscribe({
      next: (r) => {
        this.versoes.set(r.body.itens);
        const alvo = abrirId ?? r.body.itens[0]?.id;
        if (alvo) {
          this.abrir(alvo);
        } else {
          this.carregando.set(false);
        }
      },
      error: (e: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(
          e.status === 403
            ? 'Seu perfil não tem acesso ao relatório do adversário neste clube. O gestor pode liberar.'
            : e.status === 404
              ? 'Partida não encontrada.'
              : 'Não foi possível carregar o relatório.',
        );
      },
    });
  }

  private carregarDescartes(id: string): void {
    listarSugestoesDescartadas(this.http, this.raiz, { id }).subscribe({
      next: (r) => this.atualizarDescartes(id, r.body.descartes),
      error: () =>
        this.avisos.open('Não foi possível ver quais sugestões foram descartadas.', 'Fechar', {
          duration: 5000,
        }),
    });
  }

  private abrir(id: string): void {
    obterRelatorioDoAdversario(this.http, this.raiz, { id }).subscribe({
      next: (r) => {
        this.relatorio.set(r.body);
        this.carregando.set(false);
        this.descartes.set([]);
        if (this.sugestoes().length > 0) this.carregarDescartes(id);
      },
      error: () => {
        this.carregando.set(false);
        this.avisos.open('Não foi possível abrir a versão.', 'Fechar', { duration: 5000 });
      },
    });
    this.fontes.set(null);
    obterFontesDoRelatorio(this.http, this.raiz, { id }).subscribe({
      next: (r) => this.fontes.set(r.body),
      error: () => this.fontes.set(null),
    });
    this.comparacao.set(null);
    compararRelatorios(this.http, this.raiz, { id }).subscribe({
      next: (r) => this.comparacao.set(r.body),
      error: () => this.comparacao.set(null),
    });
  }
}

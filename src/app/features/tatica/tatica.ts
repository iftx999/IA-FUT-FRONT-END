import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarPartidas } from '../../api/fn/calendario/listar-partidas';
import { obterPartida } from '../../api/fn/calendario/obter-partida';
import { resumoDisciplinar } from '../../api/fn/disciplina/resumo-disciplinar';
import { listarFormacoes } from '../../api/fn/tatica/listar-formacoes';
import { obterEscalacao } from '../../api/fn/tatica/obter-escalacao';
import { salvarEscalacao } from '../../api/fn/tatica/salvar-escalacao';
import { usarVersaoNoJogo } from '../../api/fn/tatica/usar-versao-no-jogo';
import {
  AtletaResposta,
  AtletaResumoResposta,
  EscalacaoResposta,
  FormacaoResposta,
  PartidaResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { dataEHoraLocal, dataPorExtenso } from '../calendario/datas';
import { ElencoAtivo } from '../elenco/elenco-ativo';
import { FadigaDoElenco } from '../fadiga/fadiga-do-elenco';
import { Fadiga, NAO_CALCULADA } from '../fadiga/rotulos';
import { POSICOES, siglaPosicao, status } from '../elenco/rotulos';
import { CampoTatico, Ferramenta, SoltarNaVaga } from './campo-tatico';
import {
  FUNCOES,
  FuncaoDaSeta,
  Ponto,
  acompanhar,
  compararTimes,
  funcaoDaSeta,
  lugarDeCadaAtleta,
  lugares,
} from './desenho';
import { EscalacaoDoAdversario } from './escalacao-do-adversario';
import {
  Aviso,
  Destino,
  EDITORES_DA_ESCALACAO,
  EstadoDaEscalacao,
  RASCUNHO_VAZIO,
  Rascunho,
  VAZIA,
  Versao,
  avisoDe,
  comparar,
  completa,
  efeitoDaSimulacao,
  escalados,
  mover,
  rascunhoDe,
} from './escalacao';
import { compartilharOuBaixar, gerarImagem } from './imagem';
import { JogadorEmCampo, nomeCurto } from './jogador';

/** O gerador perde o "| null" do contrato (a anterior é anulável no OpenAPI). */
interface EscalacoesDaPartida {
  readonly anterior: EscalacaoResposta | null;
  readonly versoes: readonly EscalacaoResposta[];
  readonly maximoReservas: number;
  readonly maximoSetas: number;
}

const ORDEM_POSICAO = new Map(POSICOES.map((p, i) => [p.valor, i]));

/**
 * Campo tático (T009): escalação da partida com formação, titulares por vaga e banco. Edição por
 * arrastar (CDK) ou por toque (seleciona o atleta, toca a vaga). Só GESTOR e COMISSAO_TECNICA
 * editam; os demais perfis só veem. O campo alterna para a escalação provável do adversário (T029).
 * Avisa na hora ao escalar suspenso, lesionado ou pendurado. Posição livre, setas, versões A e B e o
 * modo "e se" são da T034: nada é gravado antes de Salvar (ou de confirmar a simulação).
 */
@Component({
  selector: 'app-tatica',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    Icone,
    CampoTatico,
    EscalacaoDoAdversario,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tatica.html',
  styleUrl: './tatica.scss',
})
export default class Tatica implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  private readonly fadigaDoElenco = inject(FadigaDoElenco);
  private readonly elencoAtivo = inject(ElencoAtivo);
  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DA_ESCALACAO);

  /** Vem da query string (?partida=). Sem ela, abre o próximo jogo do clube. */
  readonly partida = input<string>();
  /** Também da query string: "adversario" abre o campo do adversário (o alerta da T029 traz). */
  readonly lado = input<string>();

  /** Que time está no campo. Trocar não recarrega nada: a edição da sua escalação continua. */
  protected readonly verAdversario = linkedSignal(() => this.lado() === 'adversario');

  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly sigla = siglaPosicao;
  protected readonly rotuloStatus = (s: AtletaResposta['status']) => status(s);

  protected readonly formacoes = signal<FormacaoResposta[]>([]);
  protected readonly codigoFormacao = signal('');
  protected readonly atletas = signal<AtletaResposta[]>([]);
  protected readonly amarelos = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly fadiga = signal<ReadonlyMap<string, Fadiga>>(new Map());
  protected readonly regrasDeFadigaSugeridas = signal(false);
  protected readonly proximas = signal<PartidaResposta[]>([]);
  protected readonly jogo = signal<PartidaResposta | null>(null);
  protected readonly estado = signal<EstadoDaEscalacao>(VAZIA);
  /** As versões como estão gravadas. */
  protected readonly versoes = signal<readonly EscalacaoResposta[]>([]);
  protected readonly versao = signal<Versao>('A');
  /** A versão que não está aberta, com a edição dela: trocar de versão não perde nada. */
  protected readonly outra = signal<Rascunho>(RASCUNHO_VAZIO);
  /** Como a escalação estava ao entrar no modo "e se"; nulo fora dele. */
  protected readonly antesDaSimulacao = signal<Rascunho | null>(null);
  protected readonly ferramenta = signal<Ferramenta>('escalar');
  protected readonly funcaoNova = signal<FuncaoDaSeta>('DESLOCAMENTO');
  protected readonly mostrarSetas = signal(true);
  protected readonly maximoSetas = signal(0);
  protected readonly exportando = signal(false);
  protected readonly compararCom = signal<'versao' | 'anterior'>('anterior');
  protected readonly funcoes = FUNCOES;
  protected readonly funcao = funcaoDaSeta;
  protected readonly anterior = signal<EscalacaoResposta | null>(null);
  protected readonly jogoAnterior = signal<PartidaResposta | null>(null);
  protected readonly maximoReservas = signal(0);
  protected readonly selecionado = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly comparando = signal(false);
  protected readonly alterada = signal(false);
  protected readonly salvando = signal(false);
  protected readonly carregando = signal(true);
  protected readonly semJogo = signal(false);

  protected readonly formacao = computed(
    () =>
      this.formacoes().find((f) => f.codigo === this.codigoFormacao()) ??
      this.formacoes()[0] ??
      null,
  );

  /** Atletas conhecidos: elenco ativo e, para escalações antigas, quem já saiu dele. */
  private readonly porId = computed(() => {
    const mapa = new Map<string, JogadorEmCampo>();
    const amarelos = this.amarelos();
    const fadiga = this.fadiga();
    const incluir = (a: AtletaResumoResposta, s: AtletaResposta['status'] | null) =>
      mapa.set(a.id, {
        ...a,
        status: s,
        amarelos: amarelos.get(a.id) ?? 0,
        fadiga: fadiga.get(a.id) ?? NAO_CALCULADA,
      });
    for (const e of [this.anterior(), ...this.versoes()]) {
      for (const a of [...(e?.titulares ?? []), ...(e?.reservas ?? [])]) incluir(a, null);
    }
    for (const a of this.atletas()) incluir(a, a.status);
    return mapa;
  });

  protected readonly salva = computed(
    () => this.versoes().find((v) => v.versao === this.versao()) ?? null,
  );
  protected readonly outraVersao = computed<Versao>(() => (this.versao() === 'A' ? 'B' : 'A'));
  protected readonly versaoDoJogo = computed(
    () => this.versoes().find((v) => v.principal)?.versao ?? null,
  );
  protected readonly simulando = computed(() => this.antesDaSimulacao() !== null);
  protected readonly outraTemTime = computed(
    () => escalados(this.outra().estado).size > 0 && this.outra().formacao !== null,
  );
  protected readonly vazia = computed(() => escalados(this.estado()).size === 0);
  /** Quem só lê vê o seletor se houver mesmo duas versões; a comissão sempre, para criar a B. */
  protected readonly mostraVersoes = computed(() => this.podeEditar || this.versoes().length > 1);

  /** As vagas como estão no campo: da formação ou no lugar livre. */
  protected readonly vagas = computed(() =>
    lugares(this.formacao()?.vagas ?? [], this.estado().posicoes),
  );
  protected readonly temPosicaoLivre = computed(
    () => Object.keys(this.estado().posicoes).length > 0,
  );
  protected readonly setasVisiveis = computed(() =>
    this.mostrarSetas() ? this.estado().setas : [],
  );
  protected readonly listaDeSetas = computed(() =>
    this.estado().setas.map((s, indice) => ({
      indice,
      funcao: funcaoDaSeta(s.funcao),
      nome: this.porId().get(s.atletaId)?.nome ?? '',
    })),
  );
  protected readonly funcoesUsadas = computed(() =>
    FUNCOES.filter((f) => this.setasVisiveis().some((s) => s.funcao === f.valor)),
  );

  protected readonly titulares = computed(() =>
    this.estado().titulares.map((id) => (id ? (this.porId().get(id) ?? null) : null)),
  );
  protected readonly reservas = computed(() =>
    this.estado()
      .reservas.map((id) => this.porId().get(id))
      .filter((j): j is JogadorEmCampo => !!j),
  );
  protected readonly foraDaEscalacao = computed(() => {
    const usados = escalados(this.estado());
    return this.atletas()
      .filter((a) => !usados.has(a.id))
      .sort(
        (a, b) =>
          (ORDEM_POSICAO.get(a.posicao) ?? 0) - (ORDEM_POSICAO.get(b.posicao) ?? 0) ||
          a.nome.localeCompare(b.nome),
      )
      .map((a) => this.porId().get(a.id)!);
  });
  protected readonly quantosTitulares = computed(
    () => this.estado().titulares.filter((t) => t !== null).length,
  );
  protected readonly podeSalvar = computed(
    () => this.podeEditar && completa(this.estado()) && this.alterada() && !this.salvando(),
  );
  protected readonly atencao = computed(() =>
    this.escaladosDe(this.estado())
      .map((j) => ({ jogador: j, aviso: avisoDe(j.nome, j.status, j.fadiga) }))
      .filter((x): x is { jogador: JogadorEmCampo; aviso: Aviso } => x.aviso !== null),
  );
  protected readonly nomeSelecionado = computed(() => {
    const id = this.selecionado();
    return id ? (this.porId().get(id)?.nome ?? '') : '';
  });
  protected readonly selecionadoEscalado = computed(() => {
    const id = this.selecionado();
    return id !== null && escalados(this.estado()).has(id);
  });

  /** O que o modo "e se" muda nos avisos em relação à escalação de antes. */
  protected readonly efeito = computed(() => {
    const antes = this.antesDaSimulacao();
    return antes
      ? efeitoDaSimulacao(this.escaladosDe(antes.estado), this.escaladosDe(this.estado()))
      : null;
  });

  protected readonly vagasDaOutra = computed(() => this.vagasDe(this.outra()));
  protected readonly titularesDaOutra = computed(() => this.jogadoresDe(this.outra().estado));
  /** Sempre da A para a B, qualquer que seja a versão aberta. */
  protected readonly diferencasDasVersoes = computed(() => {
    const aberta = { titulares: this.estado().titulares, vagas: this.vagas() };
    const outra = { titulares: this.outra().estado.titulares, vagas: this.vagasDaOutra() };
    const d = this.versao() === 'A' ? compararTimes(aberta, outra) : compararTimes(outra, aberta);
    const nome = (id: string) => this.porId().get(id)?.nome ?? '';
    return {
      soNaA: d.soNaPrimeira.map(nome),
      soNaB: d.soNaSegunda.map(nome),
      mudaram: d.mudaram.map((m) => ({ nome: nome(m.atletaId), descricao: m.descricao })),
    };
  });

  protected readonly vagasAnteriores = computed(() =>
    this.vagasDe(rascunhoDe(this.anterior() ?? undefined)),
  );
  protected readonly titularesAnteriores = computed(() =>
    (this.anterior()?.titulares ?? []).map((a) => this.porId().get(a.id) ?? null),
  );
  protected readonly diferencas = computed(() => {
    const anterior = this.anterior();
    if (!anterior) return { entraram: [], sairam: [] };
    const d = comparar(
      this.estado().titulares,
      anterior.titulares.map((a) => a.id),
    );
    const nome = (id: string) => this.porId().get(id)?.nome ?? '';
    return { entraram: d.entraram.map(nome), sairam: d.sairam.map(nome) };
  });

  /** Opções do seletor: próximos jogos do clube e o jogo aberto, se não estiver entre eles. */
  protected readonly opcoesDeJogo = computed(() => {
    const atual = this.jogo();
    const lista = this.proximas();
    return atual && !lista.some((p) => p.id === atual.id) ? [atual, ...lista] : lista;
  });

  constructor() {
    effect(() => {
      const id = this.partida();
      if (id) untracked(() => this.carregarJogo(id));
    });
  }

  ngOnInit(): void {
    listarFormacoes(this.http, this.raiz, { tamanho: 50 }).subscribe({
      next: (r) => {
        this.formacoes.set(r.body.itens);
        if (!this.codigoFormacao() && r.body.itens.length > 0) {
          this.codigoFormacao.set(r.body.itens[0].codigo);
        }
      },
    });
    this.elencoAtivo.carregar().subscribe({ next: (p) => this.atletas.set(p.itens) });
    listarPartidas(this.http, this.raiz, { periodo: 'PROXIMAS', tamanho: 10 })
      .pipe(
        map((r) => r.body.itens.filter((p) => p.situacao !== 'ADIADA')),
        catchError(() => of([] as PartidaResposta[])),
      )
      .subscribe((lista) => {
        this.proximas.set(lista);
        if (!this.partida()) {
          if (lista.length > 0) {
            this.carregarJogo(lista[0].id);
          } else {
            this.carregando.set(false);
            this.semJogo.set(true);
          }
        }
      });
  }

  protected trocarJogo(id: string): void {
    void this.router.navigate(['/tatica'], {
      queryParams: { partida: id },
      queryParamsHandling: 'merge',
    });
  }

  protected trocarLado(adversario: boolean): void {
    this.verAdversario.set(adversario);
    void this.router.navigate([], {
      queryParams: { lado: adversario ? 'adversario' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected trocarFormacao(codigo: string): void {
    const antes = this.lugaresAgora();
    this.codigoFormacao.set(codigo);
    // A formação nova começa limpa; as setas vão junto com os atletas.
    this.estado.update((e) => ({ ...e, posicoes: {} }));
    this.acompanharSetas(antes);
    this.alterada.set(true);
  }

  protected trocarFerramenta(ferramenta: Ferramenta): void {
    this.ferramenta.set(ferramenta);
    this.selecionado.set(null);
    // Desenhar com as setas escondidas não faria sentido.
    if (ferramenta === 'setas') this.mostrarSetas.set(true);
  }

  protected trocarVersao(versao: Versao): void {
    if (versao === this.versao() || this.simulando()) return;
    const guardar = this.rascunhoAberto();
    const abrir = this.outra();
    this.versao.set(versao);
    this.outra.set(guardar);
    this.abrir(abrir);
    this.selecionado.set(null);
    this.aviso.set(null);
  }

  /** Começa a versão aberta pela outra, para mudar só o que interessa. */
  protected copiarDaOutra(): void {
    this.abrir({ ...this.outra(), alterada: true });
  }

  protected alternarComparacao(): void {
    if (!this.comparando()) {
      this.compararCom.set(this.outraTemTime() || !this.anterior() ? 'versao' : 'anterior');
    }
    this.comparando.update((c) => !c);
  }

  protected usarNoJogo(): void {
    const jogo = this.jogo();
    const versao = this.versao();
    if (!jogo) return;
    usarVersaoNoJogo(this.http, this.raiz, { partidaId: jogo.id, versao }).subscribe({
      next: () => {
        this.versoes.update((vs) => vs.map((v) => ({ ...v, principal: v.versao === versao })));
        this.avisos.open(`A versão ${versao} é a do jogo.`, 'Fechar', { duration: 4000 });
      },
      error: () =>
        this.avisos.open('Não foi possível trocar a versão do jogo. Tente de novo.', 'Fechar', {
          duration: 6000,
        }),
    });
  }

  protected simular(): void {
    this.antesDaSimulacao.set(this.rascunhoAberto());
    this.selecionado.set(null);
    this.aviso.set(null);
  }

  protected descartarSimulacao(): void {
    const antes = this.antesDaSimulacao();
    if (!antes) return;
    this.antesDaSimulacao.set(null);
    this.abrir(antes);
    this.selecionado.set(null);
    this.aviso.set(null);
  }

  protected posicionar(e: { readonly vaga: number; readonly ponto: Ponto }): void {
    const antes = this.lugaresAgora();
    this.estado.update((s) => ({ ...s, posicoes: { ...s.posicoes, [e.vaga]: e.ponto } }));
    this.acompanharSetas(antes);
    this.alterada.set(true);
  }

  protected voltarAFormacao(): void {
    const antes = this.lugaresAgora();
    this.estado.update((s) => ({ ...s, posicoes: {} }));
    this.acompanharSetas(antes);
    this.alterada.set(true);
  }

  protected desenhar(e: { readonly atletaId: string; readonly destino: Ponto }): void {
    if (this.estado().setas.length >= this.maximoSetas()) {
      this.avisos.open(`O desenho aceita no máximo ${this.maximoSetas()} setas.`, 'Fechar', {
        duration: 5000,
      });
      return;
    }
    const seta = { atletaId: e.atletaId, funcao: this.funcaoNova(), ...e.destino };
    this.mudarSetas([...this.estado().setas, seta]);
  }

  protected ajustarSeta(e: { readonly indice: number; readonly destino: Ponto }): void {
    this.mudarSetas(
      this.estado().setas.map((s, i) => (i === e.indice ? { ...s, ...e.destino } : s)),
    );
  }

  protected removerSeta(indice: number): void {
    this.mudarSetas(this.estado().setas.filter((_, i) => i !== indice));
  }

  protected exportar(): void {
    const jogo = this.jogo();
    if (!jogo || this.exportando()) return;
    this.exportando.set(true);
    gerarImagem({
      titulo: `${jogo.mandante.nome} × ${jogo.visitante.nome}`,
      detalhe: [
        jogo.competicao.nome,
        dataPorExtenso(jogo.dataHora),
        this.formacao()?.nome,
        ...(this.mostraVersoes() ? [`Versão ${this.versao()}`] : []),
      ].join(' · '),
      vagas: this.vagas(),
      jogadores: this.titulares(),
      setas: this.setasVisiveis(),
    })
      .then((imagem) =>
        compartilharOuBaixar(
          imagem,
          `escalacao-${jogo.mandante.sigla}-${jogo.visitante.sigla}-${this.versao()}.png`,
        ),
      )
      .catch(() =>
        this.avisos.open('Não foi possível gerar a imagem. Tente de novo.', 'Fechar', {
          duration: 6000,
        }),
      )
      .finally(() => this.exportando.set(false));
  }

  /** Toque numa vaga: coloca o selecionado nela, ou seleciona quem está lá. */
  protected tocarVaga(vaga: number): void {
    if (!this.podeEditar) return;
    const escolhido = this.selecionado();
    const ocupante = this.estado().titulares[vaga];
    if (escolhido && escolhido !== ocupante) {
      this.aplicar(escolhido, { tipo: 'vaga', vaga });
    } else {
      this.selecionado.set(escolhido === ocupante ? null : ocupante);
    }
  }

  protected selecionar(atletaId: string): void {
    if (!this.podeEditar) return;
    // Escolher alguém da lista é para escalar: volta para a ferramenta que põe na vaga.
    this.ferramenta.set('escalar');
    this.selecionado.update((atual) => (atual === atletaId ? null : atletaId));
  }

  protected soltarNaVaga(e: SoltarNaVaga): void {
    this.aplicar(e.atletaId, { tipo: 'vaga', vaga: e.vaga });
  }

  protected soltarNoBanco(e: CdkDragDrop<unknown, unknown, string>): void {
    this.aplicar(e.item.data, { tipo: 'reservas', indice: e.currentIndex });
  }

  protected soltarNoElenco(e: CdkDragDrop<unknown, unknown, string>): void {
    this.aplicar(e.item.data, { tipo: 'elenco' });
  }

  protected paraOBanco(): void {
    const id = this.selecionado();
    if (id) this.aplicar(id, { tipo: 'reservas' });
  }

  protected tirar(): void {
    const id = this.selecionado();
    if (id) this.aplicar(id, { tipo: 'elenco' });
  }

  protected usarAnteriorComoBase(): void {
    const anterior = this.anterior();
    if (!anterior) return;
    const ativos = new Set(this.atletas().map((a) => a.id));
    const { estado, formacao } = rascunhoDe(anterior);
    this.abrir({
      formacao,
      alterada: true,
      estado: {
        titulares: estado.titulares.map((id) => (id && ativos.has(id) ? id : null)),
        reservas: estado.reservas.filter((id) => ativos.has(id)),
        posicoes: estado.posicoes,
        setas: estado.setas.filter((s) => ativos.has(s.atletaId)),
      },
    });
    this.aviso.set(null);
  }

  protected salvar(): void {
    const jogo = this.jogo();
    const formacao = this.formacao();
    if (!jogo || !formacao || !this.podeSalvar()) return;
    const e = this.estado();
    const versao = this.versao();
    this.salvando.set(true);
    salvarEscalacao(this.http, this.raiz, {
      partidaId: jogo.id,
      versao,
      body: {
        formacao: formacao.codigo,
        titulares: e.titulares.filter((t): t is string => t !== null),
        reservas: [...e.reservas],
        posicoes: Object.entries(e.posicoes).map(([vaga, p]) => ({ vaga: Number(vaga), ...p })),
        setas: [...e.setas],
      },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        // Trocou de jogo enquanto gravava: a tela já mostra outra escalação.
        if (this.jogo()?.id !== jogo.id) return;
        this.versoes.update((vs) =>
          [...vs.filter((v) => v.versao !== versao), r.body].sort((a, b) =>
            a.versao.localeCompare(b.versao),
          ),
        );
        this.alterada.set(false);
        this.antesDaSimulacao.set(null);
        this.avisos.open('Escalação salva.', 'Fechar', { duration: 4000 });
      },
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (erro.error as { detail?: string } | null)?.detail;
        this.avisos.open(
          erro.status === 400 && detalhe
            ? `Não foi possível salvar: ${detalhe}`
            : 'Não foi possível salvar a escalação. Tente de novo.',
          'Fechar',
          { duration: 6000 },
        );
      },
    });
  }

  protected nomeCurto = nomeCurto;

  private aplicar(atletaId: string, destino: Destino): void {
    if (!this.podeEditar) return;
    const atual = this.estado();
    if (
      destino.tipo === 'reservas' &&
      !atual.reservas.includes(atletaId) &&
      atual.reservas.length >= this.maximoReservas()
    ) {
      this.avisos.open(`O banco aceita no máximo ${this.maximoReservas()} reservas.`, 'Fechar', {
        duration: 5000,
      });
      return;
    }
    const antes = this.lugaresAgora();
    this.estado.set(mover(atual, atletaId, destino));
    this.acompanharSetas(antes);
    this.selecionado.set(null);
    this.alterada.set(true);
    if (destino.tipo !== 'elenco') {
      const j = this.porId().get(atletaId);
      this.aviso.set(j ? avisoDe(j.nome, j.status, j.fadiga) : null);
    }
  }

  private mudarSetas(setas: EstadoDaEscalacao['setas']): void {
    this.estado.update((s) => ({ ...s, setas }));
    this.alterada.set(true);
  }

  private rascunhoAberto(): Rascunho {
    return { formacao: this.codigoFormacao(), estado: this.estado(), alterada: this.alterada() };
  }

  private abrir(r: Rascunho): void {
    if (r.formacao) this.codigoFormacao.set(r.formacao);
    this.estado.set(r.estado);
    this.alterada.set(r.alterada);
  }

  private vagasDe(r: Rascunho) {
    const formacao = this.formacoes().find((f) => f.codigo === r.formacao);
    return lugares(formacao?.vagas ?? [], r.estado.posicoes);
  }

  private jogadoresDe(e: EstadoDaEscalacao): (JogadorEmCampo | null)[] {
    return e.titulares.map((id) => (id ? (this.porId().get(id) ?? null) : null));
  }

  private escaladosDe(e: EstadoDaEscalacao): JogadorEmCampo[] {
    return [...e.titulares, ...e.reservas]
      .map((id) => (id ? this.porId().get(id) : undefined))
      .filter((j): j is JogadorEmCampo => !!j);
  }

  private lugaresAgora(): Map<string, Ponto> {
    return lugarDeCadaAtleta(this.estado().titulares, this.vagas());
  }

  /** Depois de mudar o time ou os lugares: as setas vão com os atletas. */
  private acompanharSetas(antes: ReadonlyMap<string, Ponto>): void {
    const depois = this.lugaresAgora();
    this.estado.update((s) => ({ ...s, setas: acompanhar(s.setas, antes, depois) }));
  }

  private carregarJogo(id: string): void {
    this.carregando.set(true);
    this.semJogo.set(false);
    this.selecionado.set(null);
    this.aviso.set(null);
    this.comparando.set(false);
    this.antesDaSimulacao.set(null);
    this.ferramenta.set('escalar');
    forkJoin({
      jogo: obterPartida(this.http, this.raiz, { id }).pipe(map((r) => r.body)),
      escalacoes: obterEscalacao(this.http, this.raiz, { partidaId: id }).pipe(
        map((r) => r.body as EscalacoesDaPartida),
      ),
    }).subscribe({
      next: ({ jogo, escalacoes }) => {
        this.jogo.set(jogo);
        this.versoes.set(escalacoes.versoes);
        this.anterior.set(escalacoes.anterior);
        this.maximoReservas.set(escalacoes.maximoReservas);
        this.maximoSetas.set(escalacoes.maximoSetas);
        const gravada = (v: Versao) => rascunhoDe(escalacoes.versoes.find((e) => e.versao === v));
        this.versao.set(this.versaoDoJogo() ?? 'A');
        this.abrir(gravada(this.versao()));
        this.outra.set(gravada(this.outraVersao()));
        this.compararCom.set(escalacoes.versoes.length > 1 ? 'versao' : 'anterior');
        this.carregando.set(false);
        this.carregarAmarelos(jogo.competicao.id);
        this.carregarFadiga(jogo);
        this.jogoAnterior.set(null);
        if (escalacoes.anterior) {
          obterPartida(this.http, this.raiz, { id: escalacoes.anterior.partidaId }).subscribe({
            next: (r) => this.jogoAnterior.set(r.body),
          });
        }
      },
      error: () => {
        this.carregando.set(false);
        this.semJogo.set(true);
      },
    });
  }

  /**
   * Fadiga na data do jogo; jogo já encerrado mostra a de hoje (a do dia incluiria o próprio jogo).
   */
  private carregarFadiga(jogo: PartidaResposta): void {
    this.fadiga.set(new Map());
    const data = jogo.situacao === 'ENCERRADA' ? undefined : dataEHoraLocal(jogo.dataHora).data;
    this.fadigaDoElenco.carregar(data).subscribe((f) => {
      this.fadiga.set(f.porAtleta);
      this.regrasDeFadigaSugeridas.set(f.regrasSugeridas);
    });
  }

  private carregarAmarelos(competicaoId: string): void {
    resumoDisciplinar(this.http, this.raiz, { competicaoId, tamanho: 100 }).subscribe({
      next: (r) =>
        this.amarelos.set(new Map(r.body.itens.map((s) => [s.atleta.id, s.amarelosAcumulados]))),
      error: () => this.amarelos.set(new Map()),
    });
  }
}

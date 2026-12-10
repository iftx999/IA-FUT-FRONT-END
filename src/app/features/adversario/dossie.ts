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
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterPartida } from '../../api/fn/calendario/obter-partida';
import { gerarDossieDoAdversario } from '../../api/fn/adversario/gerar-dossie-do-adversario';
import { listarDossiesDoAdversario } from '../../api/fn/adversario/listar-dossies-do-adversario';
import { obterDossieDoAdversario } from '../../api/fn/adversario/obter-dossie-do-adversario';
import { PartidaResposta, VersaoDoDossieResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { OrigemDaMetrica } from './origem-da-metrica';
import { dataPorExtenso } from '../calendario/datas';
import { rotuloRodada } from '../calendario/rotulos';
import {
  Dossie,
  GRUPO_SELO,
  GRUPO_SITUACAO,
  LETRA,
  MetricaDeDesempenho,
  ROTULO_RESULTADO,
  ROTULO_SITUACAO,
  conversao,
  faixasDoResultado,
  media,
  resumoDasOrigens,
  saldo,
} from './rotulos';

/** Tamanho da lista de versões no seletor. Versões mais antigas seguem guardadas no back-end. */
const VERSOES_NO_SELETOR = 50;

/**
 * Dossiê do adversário de uma partida (T024): números calculados por código, com a origem de cada
 * métrica e "sem dado" no que as fontes não entregam. Rota /calendario/partidas/:id/adversario.
 */
@Component({
  selector: 'app-dossie',
  imports: [
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    Icone,
    OrigemDaMetrica,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dossie.html',
  styleUrl: './dossie.scss',
})
export default class DossieDoAdversario implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);

  /** Id da partida, da rota. */
  readonly id = input.required<string>();

  protected readonly letra = LETRA;
  protected readonly rotuloResultado = ROTULO_RESULTADO;
  protected readonly rotuloSituacao = ROTULO_SITUACAO;
  protected readonly grupoSituacao = GRUPO_SITUACAO;
  protected readonly grupoSelo = GRUPO_SELO;
  protected readonly resumoDasOrigens = resumoDasOrigens;
  protected readonly faixas = faixasDoResultado;
  protected readonly saldo = saldo;
  protected readonly media = media;
  protected readonly conversao = conversao;
  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly rotuloRodada = rotuloRodada;

  protected readonly partida = signal<PartidaResposta | null>(null);
  protected readonly versoes = signal<VersaoDoDossieResposta[]>([]);
  protected readonly dossie = signal<Dossie | null>(null);
  protected readonly carregando = signal(true);
  protected readonly gerando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly desempenhos = computed(() => {
    const d = this.dossie();
    if (!d) return [];
    const lista: { titulo: string; metrica: MetricaDeDesempenho }[] = [
      { titulo: 'Na competição', metrica: d.geral },
      { titulo: 'Como mandante', metrica: d.comoMandante },
      { titulo: 'Como visitante', metrica: d.comoVisitante },
    ];
    return lista;
  });

  /** Jogadores com status que pede atenção primeiro. */
  protected readonly desfalques = computed(
    () =>
      this.dossie()?.jogadores.filter((j) =>
        ['LESIONADO', 'SUSPENSO'].includes(j.status.valor?.situacao ?? ''),
      ).length ?? 0,
  );

  ngOnInit(): void {
    obterPartida(this.http, this.raiz, { id: this.id() }).subscribe({
      next: (r) => this.partida.set(r.body),
      error: () => this.erro.set('Partida não encontrada.'),
    });
    this.carregarVersoes(true);
  }

  protected escolherVersao(id: string): void {
    if (id === this.dossie()?.id) return;
    obterDossieDoAdversario(this.http, this.raiz, { id }).subscribe({
      next: (r) => this.dossie.set(r.body as Dossie),
      error: () =>
        this.avisos.open('Não foi possível abrir a versão.', 'Fechar', { duration: 5000 }),
    });
  }

  protected gerar(): void {
    this.gerando.set(true);
    gerarDossieDoAdversario(this.http, this.raiz, { partidaId: this.id() }).subscribe({
      next: (r) => {
        this.gerando.set(false);
        this.dossie.set(r.body as Dossie);
        this.avisos.open(`Versão ${r.body.versao} gerada com os dados de agora.`, 'Fechar', {
          duration: 4000,
        });
        this.carregarVersoes(false);
      },
      error: (e: HttpErrorResponse) => {
        this.gerando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.avisos.open(
          e.status === 400 && detalhe
            ? `Não foi possível gerar: ${detalhe}`
            : 'Não foi possível gerar o dossiê. Tente de novo.',
          'Fechar',
          { duration: 6000 },
        );
      },
    });
  }

  private carregarVersoes(abrirAMaisNova: boolean): void {
    listarDossiesDoAdversario(this.http, this.raiz, {
      partidaId: this.id(),
      tamanho: VERSOES_NO_SELETOR,
    }).subscribe({
      next: (r) => {
        this.versoes.set(r.body.itens);
        const maisNova = r.body.itens[0];
        if (abrirAMaisNova && maisNova) {
          this.escolherVersao(maisNova.id);
        }
        this.carregando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(
          e.status === 404 ? 'Partida não encontrada.' : 'Não foi possível carregar o dossiê.',
        );
      },
    });
  }
}

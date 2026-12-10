import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
  DestroyRef,
} from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatAnchor, MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarPartida } from '../../api/fn/calendario/atualizar-partida';
import { lancarPartida } from '../../api/fn/calendario/lancar-partida';
import { listarCompeticoes } from '../../api/fn/calendario/listar-competicoes';
import { obterPartida } from '../../api/fn/calendario/obter-partida';
import { registrarResultado } from '../../api/fn/calendario/registrar-resultado';
import { obterClube } from '../../api/fn/clube/obter-clube';
import {
  ClubeResposta,
  CompeticaoResposta,
  PartidaRequisicao,
  OrigemDeDadoResposta,
  PartidaResposta,
  TimeResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { LEITORES_DO_DOSSIE } from '../adversario/rotulos';
import { MinutosDaPartida } from '../carga/minutos-da-partida';
import { CartoesDaPartida } from '../disciplina/cartoes-da-partida';
import { OrigensDosDados } from '../fatos/origens';
import { SeloOrigem } from '../fatos/selo-origem';
import { EDITORES_DE_CARTOES } from '../disciplina/rotulos';
import { EDITORES_DO_CALENDARIO } from './calendario';
import { dataEHoraLocal, dataPorExtenso, paraIsoComFuso } from './datas';
import { EscudoTime } from './escudo-time';
import { SITUACOES, SituacaoPartida, admitePlacar, rotuloRodada, rotuloSituacao } from './rotulos';
import { SeletorTime } from './seletor-time';

const MAXIMO_GOLS = 99;

/**
 * Partida: lançamento (rota /calendario/partidas/nova) e detalhe com edição e resultado
 * (rota /calendario/partidas/:id). Só GESTOR e COMISSAO_TECNICA alteram; os demais só leem.
 */
@Component({
  selector: 'app-partida-detalhe',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatAnchor,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
    EscudoTime,
    SeletorTime,
    CartoesDaPartida,
    MinutosDaPartida,
    SeloOrigem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './partida-detalhe.html',
  styleUrl: './partida-detalhe.scss',
})
export default class PartidaDetalhe implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  private readonly sessao = inject(Sessao);
  private readonly origens = inject(OrigensDosDados);
  private readonly destruir = inject(DestroyRef);
  protected readonly podeEditar = this.sessao.temPerfil(EDITORES_DO_CALENDARIO);
  protected readonly podeLancarCartao = this.sessao.temPerfil(EDITORES_DE_CARTOES);
  protected readonly podeVerAdversario = this.sessao.temPerfil([...LEITORES_DO_DOSSIE]);
  protected readonly podeRegistrarMinutos = this.sessao.temPerfil([
    'GESTOR',
    'COMISSAO_TECNICA',
    'PREPARACAO_FISICA',
  ]);

  /** Vem da rota (:id). Ausente no lançamento. */
  readonly id = input<string>();

  protected readonly situacoes = SITUACOES;
  protected readonly rotuloRodada = rotuloRodada;
  protected readonly rotuloSituacao = rotuloSituacao;
  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly maximoGols = MAXIMO_GOLS;

  protected readonly partida = signal<PartidaResposta | null>(null);
  /** Selo do resultado, quando ele veio de fonte externa (T014). */
  protected readonly origem = signal<OrigemDeDadoResposta | null>(null);
  private origemBuscadaPara: string | null = null;
  protected readonly clube = signal<ClubeResposta | null>(null);
  protected readonly competicoes = signal<CompeticaoResposta[]>([]);
  protected readonly naoEncontrada = signal(false);
  protected readonly salvando = signal(false);
  protected readonly timeDoClube = computed(() => this.clube()?.time.id ?? null);
  /** Só jogo do time do clube tem escalação. */
  protected readonly ehDoClube = computed(() => {
    const p = this.partida();
    const time = this.timeDoClube();
    return !!p && !!time && (p.mandante.id === time || p.visitante.id === time);
  });

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly formulario = this.fb.group({
    competicaoId: ['', [Validators.required]],
    rodada: [1, [Validators.required, Validators.min(1)]],
    descricaoRodada: ['', [Validators.maxLength(60)]],
    data: ['', [Validators.required]],
    hora: ['', [Validators.required]],
    mandante: new FormControl<TimeResposta | null>(null, [Validators.required]),
    visitante: new FormControl<TimeResposta | null>(null, [Validators.required]),
  });

  protected readonly resultado = this.fb.group({
    situacao: ['AGENDADA' as SituacaoPartida],
    golsMandante: [0],
    golsVisitante: [0],
  });

  private readonly mandante = toSignal(this.formulario.controls.mandante.valueChanges, {
    initialValue: null,
  });
  private readonly visitante = toSignal(this.formulario.controls.visitante.valueChanges, {
    initialValue: null,
  });
  protected readonly idMandante = computed(() => this.mandante()?.id ?? null);
  protected readonly idVisitante = computed(() => this.visitante()?.id ?? null);
  protected readonly mesmosTimes = computed(
    () => this.idMandante() !== null && this.idMandante() === this.idVisitante(),
  );
  private readonly situacaoEscolhida = toSignal(this.resultado.controls.situacao.valueChanges, {
    initialValue: 'AGENDADA' as SituacaoPartida,
  });
  protected readonly comPlacar = computed(() => admitePlacar(this.situacaoEscolhida()));

  ngOnInit(): void {
    const id = this.id();
    if (!this.podeEditar) {
      this.formulario.disable();
      this.resultado.disable();
    }
    obterClube(this.http, this.raiz).subscribe({
      next: (r) => {
        this.clube.set(r.body);
        if (!id && !this.formulario.controls.mandante.value) {
          this.formulario.controls.mandante.setValue(r.body.time);
        }
      },
    });
    listarCompeticoes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => {
        this.competicoes.set(r.body.itens);
        if (!id && r.body.itens.length > 0 && !this.formulario.controls.competicaoId.value) {
          this.formulario.controls.competicaoId.setValue(r.body.itens[0].id);
        }
      },
    });
    if (id) {
      obterPartida(this.http, this.raiz, { id }).subscribe({
        next: (r) => this.exibir(r.body),
        error: () => this.naoEncontrada.set(true),
      });
    }
  }

  protected ajustarGols(campo: 'golsMandante' | 'golsVisitante', delta: number): void {
    const controle = this.resultado.controls[campo];
    controle.setValue(Math.min(MAXIMO_GOLS, Math.max(0, controle.value + delta)));
    controle.markAsDirty();
  }

  protected salvar(): void {
    const f = this.formulario.getRawValue();
    if (this.formulario.invalid || !f.mandante || !f.visitante || this.mesmosTimes()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const body: PartidaRequisicao = {
      competicaoId: f.competicaoId,
      rodada: f.rodada,
      descricaoRodada: f.descricaoRodada.trim() || undefined,
      dataHora: paraIsoComFuso(f.data, f.hora),
      mandanteId: f.mandante.id,
      visitanteId: f.visitante.id,
    };
    const id = this.id();
    this.salvando.set(true);
    (id
      ? atualizarPartida(this.http, this.raiz, { id, body })
      : lancarPartida(this.http, this.raiz, { body })
    ).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.avisos.open(id ? 'Partida atualizada.' : 'Partida lançada.', 'Fechar', {
          duration: 4000,
        });
        if (id) {
          this.exibir(r.body);
        } else {
          void this.router.navigate(['/calendario/partidas', r.body.id]);
        }
      },
      error: (e: HttpErrorResponse) => this.falhou(e),
    });
  }

  protected salvarResultado(): void {
    const id = this.id();
    if (!id) return;
    const r = this.resultado.getRawValue();
    const comPlacar = admitePlacar(r.situacao);
    this.salvando.set(true);
    registrarResultado(this.http, this.raiz, {
      id,
      body: {
        situacao: r.situacao,
        golsMandante: comPlacar ? r.golsMandante : null,
        golsVisitante: comPlacar ? r.golsVisitante : null,
      },
    }).subscribe({
      next: (resposta) => {
        this.salvando.set(false);
        this.avisos.open('Resultado salvo.', 'Fechar', { duration: 4000 });
        this.exibir(resposta.body);
      },
      error: (e: HttpErrorResponse) => this.falhou(e),
    });
  }

  private falhou(e: HttpErrorResponse): void {
    this.salvando.set(false);
    const detalhe = (e.error as { detail?: string } | null)?.detail;
    this.avisos.open(
      e.status === 400 && detalhe
        ? `Não foi possível salvar: ${detalhe}`
        : 'Não foi possível salvar. Confira os dados e tente de novo.',
      'Fechar',
      { duration: 6000 },
    );
  }

  private buscarOrigem(id: string): void {
    if (this.origemBuscadaPara === id) return;
    this.origemBuscadaPara = id;
    this.origem.set(null);
    this.origens
      .de([id])
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (m) => this.origem.set(m.get(id) ?? null),
        error: () => this.origem.set(null),
      });
  }

  private exibir(p: PartidaResposta): void {
    this.partida.set(p);
    this.buscarOrigem(p.id);
    const { data, hora } = dataEHoraLocal(p.dataHora);
    this.formulario.reset({
      competicaoId: p.competicao.id,
      rodada: p.rodada.numero,
      descricaoRodada: p.rodada.descricao ?? '',
      data,
      hora,
      mandante: p.mandante,
      visitante: p.visitante,
    });
    // A competição de uma partida lançada não muda (o back recusa).
    this.formulario.controls.competicaoId.disable();
    this.resultado.reset({
      situacao: p.situacao,
      golsMandante: p.golsMandante ?? 0,
      golsVisitante: p.golsVisitante ?? 0,
    });
  }
}

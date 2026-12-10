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
import { FormArray, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterMinutosDaPartida } from '../../api/fn/carga/obter-minutos-da-partida';
import { registrarMinutosDaPartida } from '../../api/fn/carga/registrar-minutos-da-partida';
import { AtletaResposta, MinutosDaPartidaResposta, PartidaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ElencoAtivo } from '../elenco/elenco-ativo';
import { siglaPosicao } from '../elenco/rotulos';

/** Mesmo limite do back (Minutagem.DURACAO_MAXIMA): cobre prorrogação e acréscimos. */
const DURACAO_MAXIMA = 150;

/**
 * Minutos jogados pelos atletas do clube numa partida: linha do tempo de cada um, a partir da
 * escalação, das substituições e das expulsões com minuto. Quem edita registra a duração e as
 * substituições depois que a partida começa.
 */
@Component({
  selector: 'app-minutos-da-partida',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatIconButton,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './minutos-da-partida.html',
  styleUrl: './minutos-da-partida.scss',
})
export class MinutosDaPartida {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly elencoAtivo = inject(ElencoAtivo);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly partida = input.required<PartidaResposta>();
  readonly podeEditar = input(false);

  protected readonly siglaPosicao = siglaPosicao;
  protected readonly duracaoMaxima = DURACAO_MAXIMA;
  protected readonly minutos = signal<MinutosDaPartidaResposta | null>(null);
  protected readonly atletas = signal<ReadonlyMap<string, AtletaResposta>>(new Map());
  protected readonly editando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.group({
    duracaoMin: [90, [Validators.required, Validators.min(1), Validators.max(DURACAO_MAXIMA)]],
    substituicoes: this.fb.array<ReturnType<MinutosDaPartida['novaSubstituicao']>>([]),
  });

  protected readonly podeRegistrar = computed(
    () => this.podeEditar() && (this.minutos()?.podeRegistrar ?? false),
  );
  /** Quem pode sair: titulares e reservas (o back confere se estava em campo no minuto). */
  protected readonly escalados = computed(() => {
    const m = this.minutos();
    if (!m) return [];
    const titulares = m.participacoes.filter((p) => p.titular).map((p) => p.atletaId);
    return [...titulares, ...m.reservas];
  });

  constructor() {
    effect(() => {
      const id = this.partida().id;
      untracked(() => this.carregar(id));
    });
    this.elencoAtivo.carregar().subscribe({
      next: (p) => this.atletas.set(new Map(p.itens.map((a) => [a.id, a]))),
    });
  }

  protected get substituicoes(): FormArray<ReturnType<MinutosDaPartida['novaSubstituicao']>> {
    return this.formulario.controls.substituicoes;
  }

  protected nome(id: string): string {
    return this.atletas().get(id)?.nome ?? 'Atleta fora do elenco ativo';
  }

  protected sigla(id: string): string {
    const a = this.atletas().get(id);
    return a ? siglaPosicao(a.posicao) : '–';
  }

  /** Posição (%) de um minuto na faixa da partida. */
  protected pos(minuto: number): number {
    const duracao = this.minutos()?.duracaoMin ?? 90;
    return (Math.min(minuto, duracao) / duracao) * 100;
  }

  protected editar(): void {
    const m = this.minutos();
    if (!m) return;
    this.substituicoes.clear();
    m.substituicoes.forEach((s) =>
      this.substituicoes.push(this.novaSubstituicao(s.minuto, s.saiId, s.entraId)),
    );
    this.formulario.controls.duracaoMin.setValue(m.duracaoMin);
    this.erro.set(null);
    this.editando.set(true);
  }

  protected adicionar(): void {
    this.substituicoes.push(this.novaSubstituicao(null, '', ''));
  }

  protected tirar(i: number): void {
    this.substituicoes.removeAt(i);
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const f = this.formulario.getRawValue();
    this.salvando.set(true);
    this.erro.set(null);
    registrarMinutosDaPartida(this.http, this.raiz, {
      id: this.partida().id,
      body: {
        duracaoMin: f.duracaoMin,
        substituicoes: f.substituicoes.map((s) => ({
          minuto: s.minuto as number,
          saiId: s.saiId,
          entraId: s.entraId,
        })),
      },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.minutos.set(r.body);
        this.editando.set(false);
        this.avisos.open('Minutos registrados.', 'Fechar', { duration: 4000 });
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          (e.status === 400 || e.status === 409) && detalhe
            ? `Não foi possível salvar: ${detalhe}`
            : 'Não foi possível salvar os minutos. Tente de novo.',
        );
      },
    });
  }

  private novaSubstituicao(minuto: number | null, saiId: string, entraId: string) {
    return this.fb.group({
      minuto: [minuto, [Validators.required, Validators.min(0), Validators.max(DURACAO_MAXIMA)]],
      saiId: [saiId, [Validators.required]],
      entraId: [entraId, [Validators.required]],
    });
  }

  private carregar(partidaId: string): void {
    obterMinutosDaPartida(this.http, this.raiz, { id: partidaId }).subscribe({
      next: (r) => this.minutos.set(r.body),
      error: () => this.minutos.set(null),
    });
  }
}

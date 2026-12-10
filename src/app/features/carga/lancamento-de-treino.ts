import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { startWith } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { lancarCarga } from '../../api/fn/carga/lancar-carga';
import { ResumoDeCargaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { siglaPosicao } from '../elenco/rotulos';
import { hojeEmBrasilia } from './periodo';

/** Mesmos limites do back (CargaTreino). */
export const MINUTOS_MAXIMOS = 600;
export const CARGA_MAXIMA = 999999.99;
export const PSE_MAXIMA = 10;

/**
 * Lança uma sessão de treino para um ou mais atletas: valores padrão para o grupo, ajuste por
 * atleta. Mesma data e sessão substituem o lançamento anterior do atleta.
 */
@Component({
  selector: 'app-lancamento-de-treino',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatCheckbox,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lancamento-de-treino.html',
  styleUrl: './lancamento-de-treino.scss',
})
export class LancamentoDeTreino {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly atletas = input.required<readonly ResumoDeCargaResposta[]>();
  readonly salvo = output<void>();
  readonly fechar = output<void>();

  protected readonly siglaPosicao = siglaPosicao;
  protected readonly hoje = hojeEmBrasilia();
  protected readonly minutosMaximos = MINUTOS_MAXIMOS;
  protected readonly pseMaxima = PSE_MAXIMA;
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.group({
    data: [this.hoje, [Validators.required]],
    sessao: [1, [Validators.required]],
    minutos: [null as number | null, [Validators.min(1), Validators.max(MINUTOS_MAXIMOS)]],
    carga: [null as number | null, [Validators.min(0), Validators.max(CARGA_MAXIMA)]],
    pse: [null as number | null, [Validators.min(0), Validators.max(PSE_MAXIMA)]],
    linhas: this.fb.array<ReturnType<LancamentoDeTreino['novaLinha']>>([]),
  });

  private readonly valor = toSignal(
    this.formulario.valueChanges.pipe(startWith(this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );
  protected readonly marcados = computed(
    () => (this.valor().linhas ?? []).filter((l) => l.selecionado).length,
  );

  constructor() {
    effect(() => {
      const atletas = this.atletas();
      untracked(() => {
        const linhas = this.linhas;
        linhas.clear();
        atletas.forEach((a) => linhas.push(this.novaLinha(a.atletaId)));
      });
    });
  }

  protected get linhas(): FormArray<ReturnType<LancamentoDeTreino['novaLinha']>> {
    return this.formulario.controls.linhas;
  }

  private novaLinha(atletaId: string) {
    return this.fb.group({
      atletaId: [atletaId],
      selecionado: [false],
      minutos: [null as number | null, [Validators.min(1), Validators.max(MINUTOS_MAXIMOS)]],
      carga: [null as number | null, [Validators.min(0), Validators.max(CARGA_MAXIMA)]],
      pse: [null as number | null, [Validators.min(0), Validators.max(PSE_MAXIMA)]],
    });
  }

  protected marcarTodos(marcar: boolean): void {
    this.linhas.controls.forEach((l) => l.controls.selecionado.setValue(marcar));
  }

  /** Copia os valores do grupo para os atletas marcados. */
  protected aplicarAosMarcados(): void {
    const { minutos, carga, pse } = this.formulario.getRawValue();
    this.linhas.controls
      .filter((l) => l.controls.selecionado.value)
      .forEach((l) => l.patchValue({ minutos, carga, pse }));
  }

  protected salvar(): void {
    this.erro.set(null);
    const f = this.formulario.getRawValue();
    const marcadas = f.linhas.filter((l) => l.selecionado);
    if (marcadas.length === 0) {
      this.erro.set('Marque ao menos um atleta.');
      return;
    }
    const incompletas = marcadas.filter(
      (l) => (l.minutos ?? f.minutos) === null || (l.carga ?? f.carga) === null,
    );
    if (this.formulario.invalid || incompletas.length > 0) {
      this.formulario.markAllAsTouched();
      this.erro.set(
        incompletas.length > 0
          ? 'Informe minutos e carga (no grupo ou em cada atleta marcado).'
          : 'Confira os campos destacados.',
      );
      return;
    }
    this.salvando.set(true);
    lancarCarga(this.http, this.raiz, {
      body: {
        data: f.data,
        sessao: f.sessao,
        atletas: marcadas.map((l) => ({
          atletaId: l.atletaId,
          minutos: (l.minutos ?? f.minutos) as number,
          carga: (l.carga ?? f.carga) as number,
          pse: l.pse ?? f.pse,
        })),
      },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        const n = r.body.length;
        this.avisos.open(
          n === 1 ? 'Treino lançado.' : `Treino lançado para ${n} atletas.`,
          'Fechar',
          { duration: 4000 },
        );
        this.marcarTodos(false);
        this.salvo.emit();
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          e.status === 400 && detalhe
            ? `Não foi possível lançar: ${detalhe}.`
            : 'Não foi possível lançar o treino. Tente de novo.',
        );
      },
    });
  }
}

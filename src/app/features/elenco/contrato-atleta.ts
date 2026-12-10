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
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiConfiguration } from '../../api/api-configuration';
import { definirContrato } from '../../api/fn/elenco/definir-contrato';
import { obterContrato } from '../../api/fn/elenco/obter-contrato';
import { ContratoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { dataBr, hojeIso } from './rotulos';

function periodoValido(grupo: AbstractControl): ValidationErrors | null {
  const inicio = grupo.get('inicio')?.value as string;
  const fim = grupo.get('fim')?.value as string;
  return inicio && fim && fim < inicio ? { periodo: true } : null;
}

/** Contrato do atleta. Só é renderizado para GESTOR; o back-end recusa os demais perfis. */
@Component({
  selector: 'app-contrato-atleta',
  imports: [ReactiveFormsModule, MatButton, MatFormField, MatLabel, MatError, MatInput, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="painel" aria-labelledby="titulo-contrato">
      <div class="painel-titulo">
        <h2 id="titulo-contrato">Contrato</h2>
        <span class="restrito"><app-icone nome="cadeado" />Só gestor</span>
      </div>
      <div class="painel-corpo">
        @if (carregado()) {
          @if (vigencia(); as v) {
            <p class="vigencia {{ v.situacao }}">
              <app-icone nome="contrato" />
              <span>{{ v.texto }}</span>
            </p>
          } @else {
            <p class="vigencia sem">
              <app-icone nome="contrato" /><span>Nenhum contrato cadastrado.</span>
            </p>
          }
          <form class="formulario-grade" [formGroup]="formulario" (ngSubmit)="salvar()" novalidate>
            <mat-form-field>
              <mat-label>Início</mat-label>
              <input matInput type="date" formControlName="inicio" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Fim</mat-label>
              <input matInput type="date" formControlName="fim" />
              @if (formulario.errors?.['periodo']) {
                <mat-error>O fim não pode ser antes do início.</mat-error>
              }
            </mat-form-field>
            @if (formulario.errors?.['periodo'] && formulario.controls.fim.touched) {
              <p class="erro-periodo" role="alert">O fim não pode ser antes do início.</p>
            }
            <button
              mat-flat-button
              type="submit"
              [disabled]="salvando() || formulario.pristine || formulario.invalid"
            >
              {{ contrato() ? 'Salvar contrato' : 'Cadastrar contrato' }}
            </button>
          </form>
        }
      </div>
    </section>
  `,
  styles: `
    .restrito {
      display: inline-flex;
      gap: 0.375rem;
      align-items: center;
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
    }
    .restrito app-icone {
      width: 1rem;
      height: 1rem;
    }
    .vigencia {
      display: flex;
      gap: 0.625rem;
      align-items: center;
      margin: 0 0 1.25rem;
      padding: 0.75rem 0.875rem;
      font-weight: 500;
      border-radius: 0.75rem;
      background: var(--status-neutro-fundo);
      color: var(--status-neutro);
    }
    .vigencia.vigente {
      color: var(--status-bom);
      background: var(--status-bom-fundo);
    }
    .vigencia.encerrado {
      color: var(--status-critico);
      background: var(--status-critico-fundo);
    }
    .erro-periodo {
      margin: -0.25rem 0 0.5rem;
      font-size: 0.8125rem;
      color: var(--status-critico);
    }
    button[type='submit'] {
      justify-self: end;
    }
  `,
})
export class ContratoAtleta implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);

  readonly atletaId = input.required<string>();

  protected readonly carregado = signal(false);
  protected readonly salvando = signal(false);
  protected readonly contrato = signal<ContratoResposta | null>(null);

  /** Resumo do período, só com datas (sem regras de alerta de vencimento: não definidas). */
  protected readonly vigencia = computed(() => {
    const c = this.contrato();
    if (!c) {
      return null;
    }
    const hoje = hojeIso();
    if (hoje < c.inicio) {
      return {
        situacao: 'futuro',
        texto: `Começa em ${dataBr(c.inicio)}, termina em ${dataBr(c.fim)}`,
      };
    }
    if (hoje > c.fim) {
      return { situacao: 'encerrado', texto: `Encerrado em ${dataBr(c.fim)}` };
    }
    return { situacao: 'vigente', texto: `Vigente até ${dataBr(c.fim)}` };
  });

  protected readonly formulario = inject(NonNullableFormBuilder).group(
    { inicio: ['', Validators.required], fim: ['', Validators.required] },
    { validators: periodoValido },
  );

  ngOnInit(): void {
    obterContrato(this.http, this.raiz, { atletaId: this.atletaId() }).subscribe({
      next: (r) => {
        this.exibir(r.body);
        this.carregado.set(true);
      },
      error: (erro: unknown) => {
        this.carregado.set(true);
        if (!(erro instanceof HttpErrorResponse && erro.status === 404)) {
          this.avisos.open('Não foi possível carregar o contrato.', 'Fechar', { duration: 6000 });
        }
      },
    });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    definirContrato(this.http, this.raiz, {
      atletaId: this.atletaId(),
      body: this.formulario.getRawValue(),
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.exibir(r.body);
        this.avisos.open('Contrato salvo.', 'Fechar', { duration: 4000 });
      },
      error: () => {
        this.salvando.set(false);
        this.avisos.open('Não foi possível salvar o contrato.', 'Fechar', { duration: 6000 });
      },
    });
  }

  private exibir(contrato: ContratoResposta): void {
    this.contrato.set(contrato);
    this.formulario.reset({ inicio: contrato.inicio, fim: contrato.fim });
  }
}

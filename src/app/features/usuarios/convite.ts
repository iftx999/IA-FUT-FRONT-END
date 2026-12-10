import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { ApiConfiguration } from '../../api/api-configuration';
import { convidarUsuario } from '../../api/fn/usuarios/convidar-usuario';
import { ConviteResposta } from '../../api/models';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { Perfil, ROTULO_PERFIL, TODOS_OS_PERFIS } from '../../core/auth/perfis';

/** Formulário de convite. A pessoa define a própria senha pelo link do e-mail. */
@Component({
  selector: 'app-convite',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="painel" [formGroup]="formulario" (ngSubmit)="convidar()" novalidate>
      <div class="painel-titulo"><h2>Convidar pessoa</h2></div>
      <div class="painel-corpo campos">
        <mat-form-field>
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" autocomplete="off" />
          <mat-error>Informe o nome, com até 120 letras.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>E-mail</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="off" />
          <mat-error>Informe um e-mail válido.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Perfil</mat-label>
          <mat-select formControlName="perfil">
            @for (p of perfis; track p) {
              <mat-option [value]="p">{{ rotulo[p] }}</mat-option>
            }
          </mat-select>
          <mat-error>Escolha o perfil.</mat-error>
        </mat-form-field>
        @if (formulario.controls.perfil.value === 'MEDICO') {
          <p class="nota">Este perfil lê diagnósticos e tratamentos dos atletas.</p>
        }
        @if (erro(); as mensagem) {
          <p class="erro" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
        }
        <div class="acoes">
          <button mat-flat-button type="submit" [disabled]="enviando()">
            <app-icone nome="enviar" />{{ enviando() ? 'Enviando…' : 'Enviar convite' }}
          </button>
          <button mat-button type="button" (click)="cancelado.emit()">Cancelar</button>
        </div>
      </div>
    </form>
  `,
  styles: `
    .campos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      gap: 1rem;
    }
    .nota,
    .erro,
    .acoes {
      grid-column: 1 / -1;
      margin: 0;
    }
    .nota {
      font-size: 0.875rem;
      color: var(--gf-tinta-suave);
    }
    .erro {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      color: var(--status-critico);
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
  `,
})
export class Convite {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly convidado = output<ConviteResposta>();
  readonly cancelado = output<void>();

  protected readonly perfis = TODOS_OS_PERFIS;
  protected readonly rotulo = ROTULO_PERFIL;
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    perfil: new FormControl<Perfil | null>(null, Validators.required),
  });

  protected convidar(): void {
    const { nome, email, perfil } = this.formulario.getRawValue();
    if (this.formulario.invalid || !perfil) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    convidarUsuario(this.http, this.raiz, { body: { nome, email, perfil } }).subscribe({
      next: (r) => this.convidado.emit(r.body),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível enviar o convite agora.'));
      },
    });
  }
}

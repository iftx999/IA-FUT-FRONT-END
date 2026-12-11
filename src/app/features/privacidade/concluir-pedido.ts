import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ApiConfiguration } from '../../api/api-configuration';
import { concluirPedidoDoTitular } from '../../api/fn/privacidade/concluir-pedido-do-titular';
import { PedidoDoTitularResposta } from '../../api/models';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';

/** Resposta dada ao atleta. Depois de concluído, o pedido não muda mais. */
@Component({
  selector: 'app-concluir-pedido',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatInput,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="formulario" (ngSubmit)="concluir()" novalidate>
      <mat-button-toggle-group
        class="segmentado"
        formControlName="situacao"
        aria-label="Como terminou"
        hideSingleSelectionIndicator
      >
        <mat-button-toggle value="ATENDIDO">Atendido</mat-button-toggle>
        <mat-button-toggle value="RECUSADO">Recusado</mat-button-toggle>
      </mat-button-toggle-group>
      <mat-form-field>
        <mat-label>O que foi respondido ao atleta</mat-label>
        <textarea matInput rows="2" maxlength="500" formControlName="resposta"></textarea>
        <mat-hint
          >Não escreva diagnóstico nem tratamento. Depois de concluir, não muda mais.</mat-hint
        >
        <mat-error>Registre o que foi respondido.</mat-error>
      </mat-form-field>
      @if (erro(); as mensagem) {
        <p class="erro" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
      }
      <div>
        <button mat-flat-button type="submit" [disabled]="enviando()">Concluir pedido</button>
      </div>
    </form>
  `,
  styles: `
    form {
      display: grid;
      gap: 1rem;
      justify-items: start;
    }
    mat-form-field {
      width: 100%;
      max-width: 48rem;
    }
    .erro {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      margin: 0;
      color: var(--status-critico);
    }
  `,
})
export class ConcluirPedido {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly pedidoId = input.required<string>();
  readonly concluido = output<PedidoDoTitularResposta>();

  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly formulario = inject(NonNullableFormBuilder).group({
    situacao: new FormControl<'ATENDIDO' | 'RECUSADO'>('ATENDIDO', { nonNullable: true }),
    resposta: ['', [Validators.required, Validators.maxLength(500), Validators.pattern(/\S/)]],
  });

  protected concluir(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    concluirPedidoDoTitular(this.http, this.raiz, {
      id: this.pedidoId(),
      body: this.formulario.getRawValue(),
    }).subscribe({
      next: (r) => this.concluido.emit(r.body),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível concluir o pedido agora.'));
      },
    });
  }
}

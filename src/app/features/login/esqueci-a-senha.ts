import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { pedirRecuperacaoDeSenha } from '../../api/fn/autenticacao/pedir-recuperacao-de-senha';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { Entrada } from '../../layout/entrada';

/** Pede o link para definir a senha de novo. A resposta é igual exista ou não o e-mail. */
@Component({
  selector: 'app-esqueci-a-senha',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    Icone,
    Entrada,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-entrada
      titulo="Esqueci a senha"
      apoio="Informe seu e-mail para receber um link e escolher uma senha nova."
    >
      <form [formGroup]="formulario" (ngSubmit)="enviar()" novalidate>
        @if (enviado(); as email) {
          <p class="certo" role="status">
            <app-icone nome="confirmar" />
            <span>
              Se {{ email }} tiver cadastro, o link chega em instantes. Confira também o spam.
            </span>
          </p>
        } @else {
          <mat-form-field>
            <mat-label>E-mail</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              autocomplete="username"
              placeholder="nome@clube.com.br"
            />
            <mat-error>Informe um e-mail válido.</mat-error>
          </mat-form-field>
          @if (erro(); as mensagem) {
            <p class="alerta" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
          }
          <button mat-flat-button type="submit" class="enviar" [disabled]="enviando()">
            {{ enviando() ? 'Enviando…' : 'Enviar link' }}
          </button>
        }
        <a class="link" routerLink="/login">Voltar para entrar</a>
      </form>
    </app-entrada>
  `,
  styleUrl: './formulario.scss',
})
export default class EsqueciASenha {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });
  protected readonly enviando = signal(false);
  protected readonly enviado = signal<string | null>(null);
  protected readonly erro = signal<string | null>(null);

  protected enviar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const email = this.formulario.controls.email.value.trim();
    this.enviando.set(true);
    this.erro.set(null);
    pedirRecuperacaoDeSenha(this.http, this.raiz, { body: { email } }).subscribe({
      next: () => this.enviado.set(email),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível enviar agora. Tente novamente.'));
      },
    });
  }
}

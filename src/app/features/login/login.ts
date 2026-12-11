import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import {
  FormGroupDirective,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CampoDeSenha } from '../../compartilhado/campo-de-senha';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { destinoSeguro, rotaInicial } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { Entrada } from '../../layout/entrada';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatInput,
    Icone,
    RouterLink,
    CampoDeSenha,
    Entrada,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './formulario.scss',
})
export default class Login {
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  private readonly diretiva = viewChild(FormGroupDirective);

  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', [Validators.required, Validators.maxLength(72)]],
    codigo: ['', Validators.maxLength(20)],
  });
  /** Senha certa, falta o código: a senha fica só em memória até ele chegar. */
  protected readonly pedindoCodigo = signal(false);

  protected voltar(): void {
    this.pedindoCodigo.set(false);
    this.erro.set(null);
    this.formulario.controls.senha.reset();
    this.formulario.controls.codigo.reset();
    this.formulario.controls.codigo.removeValidators(Validators.required);
    this.formulario.controls.codigo.updateValueAndValidity();
  }

  private pedirCodigo(erro: string | null): void {
    const { codigo } = this.formulario.controls;
    // Mantém e-mail e senha, e o campo novo não nasce marcado como erro.
    this.diretiva()?.resetForm({ ...this.formulario.getRawValue(), codigo: '' });
    codigo.addValidators(Validators.required);
    codigo.updateValueAndValidity();
    this.pedindoCodigo.set(true);
    this.erro.set(erro);
  }

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    const { email, senha, codigo } = this.formulario.getRawValue();
    this.sessao.entrar(email, senha, codigo).subscribe({
      next: (usuario) => {
        const retorno = destinoSeguro(this.rota.snapshot.queryParamMap.get('retorno'));
        void this.router.navigateByUrl(retorno ?? rotaInicial(usuario.perfil));
      },
      error: (falha: unknown) => {
        this.enviando.set(false);
        if (pediuOCodigo(falha)) {
          this.pedirCodigo(falha.error.segundoFator === 'INCORRETO' ? falha.error.detail : null);
          return;
        }
        this.voltar();
        this.erro.set(
          falha instanceof HttpErrorResponse && falha.status === 401
            ? 'E-mail ou senha inválidos.'
            : mensagemDoErro(falha, 'Não foi possível entrar agora. Tente novamente.'),
        );
      },
    });
  }
}

interface FaltaOCodigo extends HttpErrorResponse {
  readonly error: { segundoFator: 'EXIGIDO' | 'INCORRETO'; detail: string };
}

function pediuOCodigo(falha: unknown): falha is FaltaOCodigo {
  const corpo = falha instanceof HttpErrorResponse ? (falha.error as unknown) : null;
  return typeof corpo === 'object' && corpo !== null && 'segundoFator' in corpo;
}

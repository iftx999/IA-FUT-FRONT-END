import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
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

  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', [Validators.required, Validators.maxLength(72)]],
  });

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    const { email, senha } = this.formulario.getRawValue();
    this.sessao.entrar(email, senha).subscribe({
      next: (usuario) => {
        const retorno = destinoSeguro(this.rota.snapshot.queryParamMap.get('retorno'));
        void this.router.navigateByUrl(retorno ?? rotaInicial(usuario.perfil));
      },
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.formulario.controls.senha.reset();
        this.erro.set(
          falha instanceof HttpErrorResponse && falha.status === 401
            ? 'E-mail ou senha inválidos.'
            : mensagemDoErro(falha, 'Não foi possível entrar agora. Tente novamente.'),
        );
      },
    });
  }
}

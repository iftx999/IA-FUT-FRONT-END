import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { abrirLinkDeSenha } from '../../api/fn/autenticacao/abrir-link-de-senha';
import { definirSenha } from '../../api/fn/autenticacao/definir-senha';
import { obterPoliticaDeSenha } from '../../api/fn/autenticacao/obter-politica-de-senha';
import { LinkDeSenhaResposta } from '../../api/models';
import { CampoDeSenha } from '../../compartilhado/campo-de-senha';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { rotaInicial } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { Entrada } from '../../layout/entrada';

/**
 * Abre o link do convite ou da recuperação (/definir-senha#token). O token vem depois do "#", que o
 * navegador não manda ao servidor, e só segue no corpo das requisições.
 */
@Component({
  selector: 'app-definir-senha',
  imports: [ReactiveFormsModule, RouterLink, MatButton, CampoDeSenha, Icone, Entrada],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-entrada [titulo]="titulo()" [apoio]="apoio()">
      @if (link(); as l) {
        <form [formGroup]="formulario" (ngSubmit)="definir()" novalidate>
          <!-- Para o gerenciador de senhas guardar a senha com o e-mail certo. -->
          <input type="email" autocomplete="username" [value]="l.email" readonly hidden />
          <app-campo-de-senha
            rotulo="Senha nova"
            preenchimento="new-password"
            [controle]="formulario.controls.senha"
            [dica]="'Pelo menos ' + minimo() + ' caracteres. Uma frase serve.'"
            [erro]="'A senha precisa ter pelo menos ' + minimo() + ' caracteres.'"
          />
          @if (erro(); as mensagem) {
            <p class="alerta" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
          }
          <button mat-flat-button type="submit" class="enviar" [disabled]="enviando()">
            {{ enviando() ? 'Salvando…' : 'Salvar e entrar' }}
          </button>
        </form>
      } @else if (invalido()) {
        <p class="alerta" role="alert">
          <app-icone nome="alerta" />
          <span>
            O link venceu, já foi usado ou foi trocado por um mais novo. Se era um convite, peça
            outro ao gestor do clube.
          </span>
        </p>
        <a class="link" routerLink="/esqueci-a-senha">Pedir uma senha nova</a>
      } @else if (erro(); as mensagem) {
        <p class="alerta" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
      }
    </app-entrada>
  `,
  styleUrl: './formulario.scss',
})
export default class DefinirSenha implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly token = inject(ActivatedRoute).snapshot.fragment ?? '';

  protected readonly link = signal<LinkDeSenhaResposta | null>(null);
  protected readonly minimo = signal(0);
  protected readonly invalido = signal(false);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly formulario = inject(NonNullableFormBuilder).group({ senha: '' });

  protected readonly titulo = computed(() => {
    if (this.invalido()) return 'Este link não vale mais';
    return this.link()?.tipo === 'CONVITE' ? 'Boas-vindas' : 'Definir a senha';
  });
  protected readonly apoio = computed(() => {
    const l = this.link();
    if (!l) return '';
    return l.tipo === 'CONVITE'
      ? `${l.nome}, escolha a senha para acessar o ${l.clube} com ${l.email}.`
      : `Escolha uma senha nova para ${l.email}.`;
  });

  ngOnInit(): void {
    if (!this.token) {
      this.invalido.set(true);
      return;
    }
    forkJoin({
      link: abrirLinkDeSenha(this.http, this.raiz, { body: { token: this.token } }),
      politica: obterPoliticaDeSenha(this.http, this.raiz),
    }).subscribe({
      next: ({ link, politica }) => {
        this.minimo.set(politica.body.tamanhoMinimo);
        const { senha } = this.formulario.controls;
        senha.addValidators([
          Validators.required,
          Validators.minLength(politica.body.tamanhoMinimo),
        ]);
        senha.updateValueAndValidity();
        this.link.set(link.body);
      },
      error: (falha: unknown) => this.falhou(falha),
    });
  }

  protected definir(): void {
    const link = this.link();
    if (!link || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { senha } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.erro.set(null);
    definirSenha(this.http, this.raiz, { body: { token: this.token, senha } }).subscribe({
      next: () => this.entrar(link.email, senha),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.falhou(falha);
      },
    });
  }

  /** A senha já foi salva: se a entrada automática falhar, a pessoa entra pela tela de login. */
  private entrar(email: string, senha: string): void {
    this.sessao.entrar(email, senha).subscribe({
      next: (u) => void this.router.navigateByUrl(rotaInicial(u.perfil), { replaceUrl: true }),
      error: () => void this.router.navigateByUrl('/login', { replaceUrl: true }),
    });
  }

  private falhou(falha: unknown): void {
    if (falha instanceof HttpErrorResponse && falha.status === 410) {
      this.link.set(null);
      this.invalido.set(true);
      return;
    }
    this.erro.set(mensagemDoErro(falha, 'Não foi possível continuar agora. Tente novamente.'));
  }
}

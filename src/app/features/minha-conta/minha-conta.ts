import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormGroupDirective,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { Router } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { trocarSenha } from '../../api/fn/autenticacao/trocar-senha';
import { obterPoliticaDeSenha } from '../../api/fn/autenticacao/obter-politica-de-senha';
import { CampoDeSenha } from '../../compartilhado/campo-de-senha';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { ROTULO_PERFIL, iniciais } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { DuasEtapas } from './duas-etapas';

/** Dados do próprio acesso e troca de senha (rota /minha-conta, todos os perfis). */
@Component({
  selector: 'app-minha-conta',
  imports: [ReactiveFormsModule, MatButton, CampoDeSenha, DuasEtapas, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pagina-topo">
      <div>
        <h1>Minha conta</h1>
        <p class="subtitulo">Para mudar nome ou perfil, fale com o gestor do clube.</p>
      </div>
    </header>
    @if (sessao.usuario(); as u) {
      <div class="partes">
        <section class="painel painel-corpo pessoa" aria-label="Seus dados">
          <span class="avatar">{{ iniciais(u.nome) }}</span>
          <div>
            <strong>{{ u.nome }}</strong>
            <span>{{ u.email }}</span>
            <span>{{ rotuloPerfil[u.perfil] }}</span>
          </div>
        </section>

        <section class="painel" aria-labelledby="titulo-senha">
          <div class="painel-titulo"><h2 id="titulo-senha">Trocar a senha</h2></div>
          <form
            class="painel-corpo formulario-grade"
            [formGroup]="formulario"
            (ngSubmit)="trocar()"
            novalidate
          >
            <input type="email" autocomplete="username" [value]="u.email" readonly hidden />
            <app-campo-de-senha rotulo="Senha atual" [controle]="formulario.controls.atual" />
            <app-campo-de-senha
              rotulo="Senha nova"
              preenchimento="new-password"
              [controle]="formulario.controls.nova"
              [dica]="'Pelo menos ' + minimo() + ' caracteres. Uma frase serve.'"
              [erro]="'A senha precisa ter pelo menos ' + minimo() + ' caracteres.'"
            />
            @if (erro(); as mensagem) {
              <p class="erro" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
            }
            @if (trocada()) {
              <p class="certo" role="status">
                <app-icone nome="confirmar" />Senha trocada. Os outros aparelhos precisam entrar de
                novo.
              </p>
            }
            <div>
              <button mat-flat-button type="submit" [disabled]="enviando()">
                {{ enviando() ? 'Trocando…' : 'Trocar senha' }}
              </button>
            </div>
          </form>
        </section>

        <section class="painel" aria-labelledby="titulo-duas-etapas">
          <div class="painel-titulo">
            <h2 id="titulo-duas-etapas">Verificação em duas etapas</h2>
          </div>
          <app-duas-etapas class="painel-corpo" />
        </section>
      </div>
    }
  `,
  styles: `
    .partes {
      display: grid;
      gap: 1.25rem;
      max-width: 34rem;
    }
    .pessoa {
      display: flex;
      gap: 0.875rem;
      align-items: center;
    }
    .pessoa div {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .pessoa div span {
      font-size: 0.875rem;
      color: var(--gf-tinta-suave);
    }
    .erro,
    .certo {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      margin: 0;
      padding: 0.75rem 1rem;
      border-radius: 0.75rem;
    }
    .erro {
      color: var(--status-critico);
      background: var(--status-critico-fundo);
    }
    .certo {
      color: var(--status-bom);
      background: var(--status-bom-fundo);
    }
  `,
})
export default class MinhaConta implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  protected readonly sessao = inject(Sessao);
  private readonly diretiva = viewChild(FormGroupDirective);

  protected readonly iniciais = iniciais;
  protected readonly rotuloPerfil = ROTULO_PERFIL;
  protected readonly minimo = signal(0);
  protected readonly enviando = signal(false);
  protected readonly trocada = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    atual: ['', Validators.required],
    nova: ['', Validators.required],
  });

  ngOnInit(): void {
    obterPoliticaDeSenha(this.http, this.raiz).subscribe((r) => {
      this.minimo.set(r.body.tamanhoMinimo);
      this.formulario.controls.nova.addValidators(Validators.minLength(r.body.tamanhoMinimo));
      this.formulario.controls.nova.updateValueAndValidity();
    });
  }

  protected trocar(): void {
    this.trocada.set(false);
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { atual, nova } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.erro.set(null);
    trocarSenha(this.http, this.raiz, { body: { senhaAtual: atual, senhaNova: nova } }).subscribe({
      next: (r) => this.continuar(r.body.tokenAcesso),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível trocar a senha agora.'));
      },
    });
  }

  /** A troca encerra todas as sessões e devolve uma nova para esta tela. */
  private continuar(token: string): void {
    this.sessao.adotar(token).subscribe({
      next: () => {
        this.enviando.set(false);
        this.trocada.set(true);
        this.diretiva()?.resetForm();
      },
      error: () => {
        this.sessao.limpar();
        void this.router.navigateByUrl('/login');
      },
    });
  }
}

import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { Observable, map } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarUsuario } from '../../api/fn/usuarios/atualizar-usuario';
import { desativarUsuario } from '../../api/fn/usuarios/desativar-usuario';
import { listarHistoricoDoUsuario } from '../../api/fn/usuarios/listar-historico-do-usuario';
import { reativarUsuario } from '../../api/fn/usuarios/reativar-usuario';
import { reenviarConvite } from '../../api/fn/usuarios/reenviar-convite';
import { removerDuasEtapasDoUsuario } from '../../api/fn/usuarios/remover-duas-etapas-do-usuario';
import { ConviteResposta, EventoDeUsuarioResposta, UsuarioDoClubeResposta } from '../../api/models';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { ROTULO_PERFIL, TODOS_OS_PERFIS } from '../../core/auth/perfis';
import { dataEHora, descricaoDo } from './rotulos';

/** O que a lista precisa saber depois de cada ação. */
export interface Mudanca {
  readonly usuario: UsuarioDoClubeResposta;
  readonly aviso: string;
}

/** Painel aberto na linha da pessoa: dados, acesso e histórico. */
@Component({
  selector: 'app-usuario-detalhe',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuario-detalhe.html',
  styleUrl: './usuario-detalhe.scss',
})
export class UsuarioDetalhe implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly usuario = input.required<UsuarioDoClubeResposta>();
  /** O próprio gestor logado: não muda o próprio perfil nem encerra o próprio acesso. */
  readonly euMesmo = input(false);
  readonly mudou = output<Mudanca>();

  protected readonly perfis = TODOS_OS_PERFIS;
  protected readonly rotulo = ROTULO_PERFIL;
  protected readonly descricaoDo = descricaoDo;
  protected readonly dataEHora = dataEHora;
  protected readonly historico = signal<readonly EventoDeUsuarioResposta[] | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly removendo = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly convidado = computed(() => this.usuario().situacao === 'CONVIDADO');

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)]],
    perfil: ['ANALISTA' as UsuarioDoClubeResposta['perfil']],
  });

  ngOnInit(): void {
    const { nome, perfil } = this.usuario();
    this.formulario.setValue({ nome, perfil });
    if (this.euMesmo()) this.formulario.controls.perfil.disable();
    this.carregarHistorico();
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const antes = this.usuario().perfil;
    this.agir(
      atualizarUsuario(this.http, this.raiz, {
        id: this.usuario().id,
        body: this.formulario.getRawValue(),
      }).pipe(
        map(({ body }) => ({
          usuario: body,
          aviso:
            body.perfil === antes
              ? 'Dados salvos.'
              : `${body.nome} agora é ${ROTULO_PERFIL[body.perfil]} e precisa entrar de novo.`,
        })),
      ),
    );
  }

  protected reenviar(): void {
    this.agir(
      reenviarConvite(this.http, this.raiz, { id: this.usuario().id }).pipe(
        map((r) => avisoDoConvite(r.body)),
      ),
    );
  }

  protected desativar(): void {
    const convite = this.convidado();
    this.agir(
      desativarUsuario(this.http, this.raiz, { id: this.usuario().id }).pipe(
        map(({ body }) => ({
          usuario: body,
          aviso: convite ? 'Convite cancelado.' : `${body.nome} não acessa mais o clube.`,
        })),
      ),
    );
  }

  protected reativar(): void {
    this.agir(
      reativarUsuario(this.http, this.raiz, { id: this.usuario().id }).pipe(
        map(({ body }) =>
          body.usuario.situacao === 'CONVIDADO'
            ? avisoDoConvite(body)
            : { usuario: body.usuario, aviso: `${body.usuario.nome} voltou a ter acesso.` },
        ),
      ),
    );
  }

  protected removerDuasEtapas(): void {
    this.agir(
      removerDuasEtapasDoUsuario(this.http, this.raiz, { id: this.usuario().id }).pipe(
        map(({ body }) => ({
          usuario: body,
          aviso: `${body.nome} volta a entrar só com a senha.`,
        })),
      ),
    );
  }

  private agir(acao: Observable<Mudanca>): void {
    this.ocupado.set(true);
    this.erro.set(null);
    acao.subscribe({
      next: (mudanca) => {
        this.ocupado.set(false);
        this.confirmando.set(false);
        this.removendo.set(false);
        this.mudou.emit(mudanca);
        this.carregarHistorico();
      },
      error: (falha: unknown) => {
        this.ocupado.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível salvar agora. Tente novamente.'));
      },
    });
  }

  private carregarHistorico(): void {
    listarHistoricoDoUsuario(this.http, this.raiz, { id: this.usuario().id }).subscribe({
      next: (r) => this.historico.set(r.body),
      error: () => this.historico.set(null),
    });
  }
}

/** O usuário fica salvo mesmo se o servidor de e-mail recusar o convite. */
export function avisoDoConvite(convite: ConviteResposta): Mudanca {
  const { usuario, emailEnviado } = convite;
  return {
    usuario,
    aviso: emailEnviado
      ? `Convite enviado para ${usuario.email}.`
      : `O e-mail para ${usuario.email} não saiu. Abra a pessoa na lista e reenvie o convite.`,
  };
}

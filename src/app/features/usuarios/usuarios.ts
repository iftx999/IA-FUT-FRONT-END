import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarUsuarios } from '../../api/fn/usuarios/listar-usuarios';
import { ConviteResposta, PaginaRespostaUsuarioDoClubeResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ROTULO_PERFIL, iniciais } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { Convite } from './convite';
import { situacaoDe } from './rotulos';
import { Mudanca, UsuarioDetalhe, avisoDoConvite } from './usuario-detalhe';

const TAMANHO_PAGINA = 20;

/** Quem acessa o clube: convidar, mudar perfil e encerrar o acesso (rota /usuarios, só GESTOR). */
@Component({
  selector: 'app-usuarios',
  imports: [MatButton, MatPaginator, Icone, Convite, UsuarioDetalhe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export default class Usuarios implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  protected readonly eu = inject(Sessao).usuario;

  protected readonly rotuloPerfil = ROTULO_PERFIL;
  protected readonly iniciais = iniciais;
  protected readonly situacaoDe = situacaoDe;
  protected readonly pagina = signal<PaginaRespostaUsuarioDoClubeResposta | null>(null);
  protected readonly erro = signal(false);
  protected readonly convidando = signal(false);
  protected readonly aberto = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  ngOnInit(): void {
    this.carregar(0);
  }

  protected mudarPagina(evento: PageEvent): void {
    this.aberto.set(null);
    this.carregar(evento.pageIndex);
  }

  protected alternar(id: string): void {
    this.aviso.set(null);
    this.aberto.update((atual) => (atual === id ? null : id));
  }

  protected abrirConvite(): void {
    this.aviso.set(null);
    this.convidando.set(true);
  }

  protected aoConvidar(convite: ConviteResposta): void {
    this.convidando.set(false);
    this.aviso.set(avisoDoConvite(convite).aviso);
    this.carregar(this.pagina()?.pagina ?? 0);
  }

  /** Troca só a linha: recarregar fecharia o painel aberto e mudaria a ordem durante a edição. */
  protected aoMudar({ usuario, aviso }: Mudanca): void {
    this.aviso.set(aviso);
    this.pagina.update(
      (p) => p && { ...p, itens: p.itens.map((u) => (u.id === usuario.id ? usuario : u)) },
    );
  }

  private carregar(numero: number): void {
    listarUsuarios(this.http, this.raiz, { pagina: numero, tamanho: TAMANHO_PAGINA }).subscribe({
      next: (r) => {
        this.erro.set(false);
        this.pagina.set(r.body);
      },
      error: () => this.erro.set(true),
    });
  }
}

import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarUsuarios } from '../../api/fn/usuarios/listar-usuarios';
import { PaginaRespostaUsuarioResposta } from '../../api/models';
import { ROTULO_PERFIL, iniciais } from '../../core/auth/perfis';

const TAMANHO_PAGINA = 20;

@Component({
  selector: 'app-usuarios',
  imports: [MatPaginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pagina-topo">
      <div>
        <h1>Usuários</h1>
        @if (pagina(); as p) {
          <p class="subtitulo">
            {{ p.totalItens }} {{ p.totalItens === 1 ? 'pessoa' : 'pessoas' }} com acesso ao clube
          </p>
        }
      </div>
    </header>
    @if (erro()) {
      <p class="painel painel-corpo" role="alert">
        Não foi possível carregar os usuários. Recarregue a página.
      </p>
    }
    @if (pagina(); as p) {
      <section class="painel">
        <ul class="lista">
          @for (u of p.itens; track u.id) {
            <li>
              <span class="avatar">{{ iniciais(u.nome) }}</span>
              <span class="pessoa">
                <strong>{{ u.nome }}</strong>
                <span>{{ u.email }}</span>
              </span>
              <span class="perfil">{{ rotuloPerfil[u.perfil] }}</span>
            </li>
          } @empty {
            <li class="vazio">Nenhum usuário.</li>
          }
        </ul>
        @if (p.totalPaginas > 1) {
          <mat-paginator
            [length]="p.totalItens"
            [pageSize]="p.tamanho"
            [pageIndex]="p.pagina"
            [hidePageSize]="true"
            (page)="mudarPagina($event)"
          />
        }
      </section>
    }
  `,
  styles: `
    .lista {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      gap: 0.875rem;
      align-items: center;
      padding: 0.875rem 1.125rem;
      border-bottom: 1px solid var(--gf-borda-suave);
    }
    li:last-child {
      border-bottom: 0;
    }
    .pessoa {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .pessoa span {
      overflow: hidden;
      font-size: 0.875rem;
      color: var(--gf-tinta-suave);
      text-overflow: ellipsis;
    }
    .perfil {
      padding: 0.1875rem 0.625rem;
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
      color: var(--gf-gramado);
      background: var(--gf-trilho);
      border-radius: 999px;
    }
    .vazio {
      color: var(--gf-tinta-suave);
    }
  `,
})
export default class Usuarios implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly rotuloPerfil = ROTULO_PERFIL;
  protected readonly iniciais = iniciais;
  protected readonly pagina = signal<PaginaRespostaUsuarioResposta | null>(null);
  protected readonly erro = signal(false);

  ngOnInit(): void {
    this.carregar(0);
  }

  protected mudarPagina(evento: PageEvent): void {
    this.carregar(evento.pageIndex);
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

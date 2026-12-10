import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { entrar } from '../../api/fn/autenticacao/entrar';
import { obterUsuarioLogado } from '../../api/fn/autenticacao/obter-usuario-logado';
import { renovarSessao } from '../../api/fn/autenticacao/renovar-sessao';
import { sair } from '../../api/fn/autenticacao/sair';
import { UsuarioResposta } from '../../api/models';
import { Perfil } from './perfis';

/**
 * Estado da sessão. O token de acesso fica só em memória; o de renovação fica em cookie HttpOnly
 * gerenciado pelo navegador. Nada da sessão vai para localStorage ou sessionStorage.
 */
@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  private readonly tokenAcesso = signal<string | null>(null);
  private readonly usuarioAtual = signal<UsuarioResposta | null>(null);
  private renovacaoEmCurso: Observable<string> | null = null;

  readonly usuario = this.usuarioAtual.asReadonly();
  readonly autenticado = computed(() => this.usuarioAtual() !== null);
  readonly perfil = computed<Perfil | null>(() => this.usuarioAtual()?.perfil ?? null);

  token(): string | null {
    return this.tokenAcesso();
  }

  temPerfil(perfis: readonly Perfil[]): boolean {
    const perfil = this.perfil();
    return perfil !== null && perfis.includes(perfil);
  }

  entrar(email: string, senha: string): Observable<UsuarioResposta> {
    return entrar(this.http, this.raiz, { body: { email, senha } }).pipe(
      tap((r) => this.tokenAcesso.set(r.body.tokenAcesso)),
      switchMap(() => this.carregarUsuario()),
    );
  }

  /** Tenta retomar a sessão pelo cookie de renovação (ex.: ao recarregar a página). */
  restaurar(): Promise<void> {
    return firstValueFrom(
      this.renovar().pipe(
        switchMap(() => this.carregarUsuario()),
        map(() => undefined),
        catchError(() => {
          this.limpar();
          return of(undefined);
        }),
      ),
    );
  }

  /** Renova o token de acesso. Chamadas simultâneas compartilham a mesma requisição. */
  renovar(): Observable<string> {
    this.renovacaoEmCurso ??= renovarSessao(this.http, this.raiz).pipe(
      map((r) => r.body.tokenAcesso),
      tap((token) => this.tokenAcesso.set(token)),
      finalize(() => (this.renovacaoEmCurso = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.renovacaoEmCurso;
  }

  sair(): Observable<void> {
    return sair(this.http, this.raiz).pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
      finalize(() => this.limpar()),
    );
  }

  limpar(): void {
    this.tokenAcesso.set(null);
    this.usuarioAtual.set(null);
  }

  private carregarUsuario(): Observable<UsuarioResposta> {
    return obterUsuarioLogado(this.http, this.raiz).pipe(
      map((r) => r.body),
      tap((usuario) => this.usuarioAtual.set(usuario)),
    );
  }
}

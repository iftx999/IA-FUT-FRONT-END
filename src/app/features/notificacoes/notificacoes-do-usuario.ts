import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { lerNotificacao } from '../../api/fn/alertas/ler-notificacao';
import { lerTodasAsNotificacoes } from '../../api/fn/alertas/ler-todas-as-notificacoes';
import { listarNotificacoes } from '../../api/fn/alertas/listar-notificacoes';
import { resumirNotificacoes } from '../../api/fn/alertas/resumir-notificacoes';
import { NotificacaoResposta, PaginaRespostaNotificacaoResposta } from '../../api/models';

/** Estado do sino, compartilhado entre o menu lateral e a barra do celular. */
@Injectable({ providedIn: 'root' })
export class NotificacoesDoUsuario {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly naoLidas = signal(0);

  atualizar(): Observable<number> {
    return resumirNotificacoes(this.http, this.raiz).pipe(
      map((r) => r.body.naoLidas),
      tap((n) => this.naoLidas.set(n)),
    );
  }

  listar(
    somenteNaoLidas: boolean,
    pagina = 0,
    tamanho = 20,
  ): Observable<PaginaRespostaNotificacaoResposta> {
    return listarNotificacoes(this.http, this.raiz, { somenteNaoLidas, pagina, tamanho }).pipe(
      map((r) => r.body),
    );
  }

  ler(id: string): Observable<NotificacaoResposta> {
    return lerNotificacao(this.http, this.raiz, { id }).pipe(
      map((r) => r.body),
      tap(() => this.naoLidas.update((n) => Math.max(0, n - 1))),
    );
  }

  lerTodas(): Observable<number> {
    return lerTodasAsNotificacoes(this.http, this.raiz).pipe(
      map((r) => r.body.naoLidas),
      tap((n) => this.naoLidas.set(n)),
    );
  }
}

import {
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { Sessao } from './sessao';

const PREFIXO_AUTENTICACAO = '/api/v1/auth/';

const TELA_EXPLICA_403 = new HttpContextToken<boolean>(() => false);

/**
 * Para a requisição cuja permissão depende de regra do clube (relatório e escalação do adversário): no
 * 403 a própria tela explica quem libera, em vez de ir para "acesso negado".
 */
export function telaExplicaO403(): HttpContext {
  return new HttpContext().set(TELA_EXPLICA_403, true);
}

function comToken<T>(req: HttpRequest<T>, token: string | null): HttpRequest<T> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

/**
 * Anexa o token de acesso. Em 401, tenta renovar a sessão uma vez e repete a requisição; se a
 * renovação falhar, encerra a sessão e volta para o login. Em 403, leva à tela de acesso negado,
 * salvo com {@link telaExplicaO403}.
 */
export const autenticacaoInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.includes(PREFIXO_AUTENTICACAO)) {
    return next(req);
  }
  const sessao = inject(Sessao);
  const router = inject(Router);

  return next(comToken(req, sessao.token())).pipe(
    catchError((erro: unknown) => {
      if (!(erro instanceof HttpErrorResponse)) {
        return throwError(() => erro);
      }
      if (erro.status === 401) {
        return sessao.renovar().pipe(
          catchError((falhaRenovacao: unknown) => {
            sessao.limpar();
            void router.navigate(['/login'], { queryParams: { retorno: router.url } });
            return throwError(() => falhaRenovacao);
          }),
          switchMap((token) => next(comToken(req, token))),
        );
      }
      if (erro.status === 403 && !req.context.get(TELA_EXPLICA_403)) {
        void router.navigate(['/acesso-negado']);
      }
      return throwError(() => erro);
    }),
  );
};

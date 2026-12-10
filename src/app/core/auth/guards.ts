import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Perfil, rotaInicial } from './perfis';
import { Sessao } from './sessao';

/** Exige sessão ativa. Esconde a interface; a autorização real é sempre do back-end. */
export const autenticadoGuard: CanActivateFn = (_rota, estado) => {
  const sessao = inject(Sessao);
  return sessao.autenticado()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { retorno: estado.url } });
};

/** Exige um dos perfis listados em {@code data.perfis} da rota. */
export const perfilGuard: CanActivateFn = (rota) => {
  const sessao = inject(Sessao);
  const perfis = (rota.data['perfis'] ?? []) as readonly Perfil[];
  return sessao.temPerfil(perfis) ? true : inject(Router).createUrlTree(['/acesso-negado']);
};

/** A tela de login só faz sentido sem sessão. */
export const anonimoGuard: CanActivateFn = () => {
  const sessao = inject(Sessao);
  return sessao.autenticado() ? inject(Router).parseUrl(rotaInicial(sessao.perfil())) : true;
};

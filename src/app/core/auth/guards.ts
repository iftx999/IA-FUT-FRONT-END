import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Perfil, rotaInicial } from './perfis';
import { Sessao } from './sessao';

const ROTA_ATIVAR_DUAS_ETAPAS = '/ativar-duas-etapas';

/** Só para quem ainda precisa ativar a verificação em duas etapas. */
export const ativarDuasEtapasGuard: CanActivateFn = () => {
  return inject(Sessao).deveAtivarDuasEtapas() ? true : inject(Router).parseUrl('/');
};

/** Exige sessão ativa. Esconde a interface; a autorização real é sempre do back-end. */
export const autenticadoGuard: CanActivateFn = (_rota, estado) => {
  const sessao = inject(Sessao);
  const router = inject(Router);
  if (!sessao.autenticado()) {
    return router.createUrlTree(['/login'], { queryParams: { retorno: estado.url } });
  }
  return sessao.deveAtivarDuasEtapas() ? router.parseUrl(ROTA_ATIVAR_DUAS_ETAPAS) : true;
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

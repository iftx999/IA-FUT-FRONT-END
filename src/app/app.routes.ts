import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, Routes, UrlTree } from '@angular/router';
import {
  anonimoGuard,
  ativarDuasEtapasGuard,
  autenticadoGuard,
  perfilGuard,
} from './core/auth/guards';
import { Perfil, rotaInicial } from './core/auth/perfis';
import { Sessao } from './core/auth/sessao';

const TITULO = 'Gestão de Futebol';

export const routes: Routes = [
  {
    path: 'login',
    title: `Entrar · ${TITULO}`,
    canActivate: [anonimoGuard],
    loadComponent: () => import('./features/login/login'),
  },
  {
    path: 'esqueci-a-senha',
    title: `Esqueci a senha · ${TITULO}`,
    loadComponent: () => import('./features/login/esqueci-a-senha'),
  },
  {
    // Sem guard: o link do e-mail vale mesmo com outra pessoa logada no aparelho.
    path: 'definir-senha',
    title: `Definir a senha · ${TITULO}`,
    loadComponent: () => import('./features/login/definir-senha'),
  },
  {
    path: 'ativar-duas-etapas',
    title: `Verificação em duas etapas · ${TITULO}`,
    canActivate: [ativarDuasEtapasGuard],
    loadComponent: () => import('./features/login/ativar-duas-etapas'),
  },
  {
    path: 'acesso-negado',
    title: `Acesso negado · ${TITULO}`,
    loadComponent: () => import('./features/acesso-negado/acesso-negado'),
  },
  {
    path: '',
    canActivate: [autenticadoGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => rotaInicial(inject(Sessao).perfil()) },
      {
        path: 'inicio',
        title: `Início · ${TITULO}`,
        loadComponent: () => import('./features/inicio/inicio'),
      },
      {
        path: 'elenco',
        title: `Elenco · ${TITULO}`,
        loadComponent: () => import('./features/elenco/elenco-lista'),
      },
      {
        path: 'elenco/novo',
        title: `Novo atleta · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR'] satisfies Perfil[] },
        loadComponent: () => import('./features/elenco/atleta-detalhe'),
      },
      {
        path: 'elenco/fonte',
        title: `Elenco pela fonte · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'ANALISTA'] satisfies Perfil[] },
        loadComponent: () => import('./features/elenco-pela-fonte/elenco-pela-fonte'),
      },
      {
        path: 'elenco/:id',
        title: `Atleta · ${TITULO}`,
        loadComponent: () => import('./features/elenco/atleta-detalhe'),
      },
      {
        path: 'elenco/:id/dados',
        title: `Cópia dos dados · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'MEDICO'] satisfies Perfil[] },
        loadComponent: () => import('./features/privacidade/copia-dos-dados'),
      },
      {
        path: 'dados-pessoais',
        title: `Dados pessoais · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'MEDICO'] satisfies Perfil[] },
        loadComponent: () => import('./features/privacidade/pedidos'),
      },
      {
        path: 'tatica',
        title: `Escalação · ${TITULO}`,
        loadComponent: () => import('./features/tatica/tatica'),
      },
      {
        path: 'carga',
        title: `Carga e minutos · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'PREPARACAO_FISICA', 'COMISSAO_TECNICA'] satisfies Perfil[] },
        loadComponent: () => import('./features/carga/carga'),
      },
      {
        path: 'carga/fadiga',
        title: `Regras de fadiga · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'PREPARACAO_FISICA', 'COMISSAO_TECNICA'] satisfies Perfil[] },
        loadComponent: () => import('./features/fadiga/regras-de-fadiga'),
      },
      {
        path: 'carga/atletas/:id',
        title: `Carga do atleta · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'PREPARACAO_FISICA'] satisfies Perfil[] },
        loadComponent: () => import('./features/carga/carga-do-atleta'),
      },
      {
        path: 'notificacoes',
        title: `Notificações · ${TITULO}`,
        loadComponent: () => import('./features/notificacoes/notificacoes'),
      },
      {
        path: 'notificacoes/preferencias',
        title: `Preferências de notificação · ${TITULO}`,
        loadComponent: () => import('./features/notificacoes/preferencias'),
      },
      {
        path: 'disciplina',
        title: `Disciplina · ${TITULO}`,
        loadComponent: () => import('./features/disciplina/disciplina'),
      },
      {
        path: 'departamento-medico',
        title: `Departamento médico · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['MEDICO'] satisfies Perfil[] },
        loadComponent: () => import('./features/medico/departamento-medico'),
      },
      {
        path: 'departamento-medico/acessos',
        title: `Acessos ao dado médico · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['MEDICO', 'GESTOR'] satisfies Perfil[] },
        loadComponent: () => import('./features/medico/acessos-dado-medico'),
      },
      {
        path: 'departamento-medico/lesoes/:id',
        title: `Lesão · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['MEDICO'] satisfies Perfil[] },
        loadComponent: () => import('./features/medico/lesao-detalhe'),
      },
      {
        path: 'calendario',
        title: `Calendário · ${TITULO}`,
        loadComponent: () => import('./features/calendario/calendario'),
      },
      {
        path: 'calendario/competicoes',
        title: `Competições · ${TITULO}`,
        loadComponent: () => import('./features/calendario/competicoes'),
      },
      {
        path: 'calendario/classificacao',
        title: `Classificação · ${TITULO}`,
        loadComponent: () => import('./features/classificacao/classificacao'),
      },
      {
        path: 'calendario/classificacao/regras',
        title: `Regras da tabela · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'COMISSAO_TECNICA'] satisfies Perfil[] },
        loadComponent: () => import('./features/classificacao/regras-da-tabela'),
      },
      {
        path: 'calendario/times/:id',
        title: `Time · ${TITULO}`,
        loadComponent: () => import('./features/classificacao/ficha-do-time'),
      },
      {
        path: 'calendario/partidas/nova',
        title: `Nova partida · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'COMISSAO_TECNICA'] satisfies Perfil[] },
        loadComponent: () => import('./features/calendario/partida-detalhe'),
      },
      {
        // Quem lê o relatório depende da regra do clube (T028): o back-end decide e a tela explica o 403.
        path: 'calendario/partidas/:id/relatorio',
        title: `Relatório do adversário · ${TITULO}`,
        loadComponent: () => import('./features/adversario/relatorio'),
      },
      {
        path: 'calendario/partidas/:id/adversario',
        title: `Dossiê do adversário · ${TITULO}`,
        // Notificações da T026 apontavam para o dossiê com ?relatorio=: seguem para a tela do relatório.
        canActivate: [linkAntigoDoRelatorio, perfilGuard],
        data: { perfis: ['GESTOR', 'COMISSAO_TECNICA', 'ANALISTA'] satisfies Perfil[] },
        loadComponent: () => import('./features/adversario/dossie'),
      },
      {
        path: 'calendario/partidas/:id',
        title: `Partida · ${TITULO}`,
        loadComponent: () => import('./features/calendario/partida-detalhe'),
      },
      {
        path: 'clube/fonte',
        title: `Montar pela fonte · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR'] satisfies Perfil[] },
        loadComponent: () => import('./features/clube-pela-fonte/clube-pela-fonte'),
      },
      {
        path: 'clube',
        title: `Clube · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR'] satisfies Perfil[] },
        loadComponent: () => import('./features/clube/clube'),
      },
      {
        path: 'importacao',
        title: `Revisão de nomes · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'ANALISTA'] satisfies Perfil[] },
        loadComponent: () => import('./features/importacao/revisao-de-nomes'),
      },
      {
        path: 'fatos',
        title: `Fatos verificados · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'ANALISTA'] satisfies Perfil[] },
        loadComponent: () => import('./features/fatos/fatos'),
      },
      {
        // Com a regra "todos os perfis" (T020), qualquer perfil adiciona; a tela trata o que cada um vê.
        path: 'fontes/catalogo',
        title: `Catálogo de fontes · ${TITULO}`,
        loadComponent: () => import('./features/catalogo-de-fontes/catalogo-de-fontes'),
      },
      {
        path: 'fontes',
        title: `Saúde das fontes · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR', 'ANALISTA'] satisfies Perfil[] },
        loadComponent: () => import('./features/fontes/saude-das-fontes'),
      },
      {
        path: 'minha-conta',
        title: `Minha conta · ${TITULO}`,
        loadComponent: () => import('./features/minha-conta/minha-conta'),
      },
      {
        path: 'usuarios',
        title: `Usuários · ${TITULO}`,
        canActivate: [perfilGuard],
        data: { perfis: ['GESTOR'] satisfies Perfil[] },
        loadComponent: () => import('./features/usuarios/usuarios'),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

/** Leva o link antigo (dossiê com ?relatorio=id) para a tela do relatório na mesma versão. */
function linkAntigoDoRelatorio(rota: ActivatedRouteSnapshot): true | UrlTree {
  const relatorio = rota.queryParamMap.get('relatorio');
  if (!relatorio) return true;
  return inject(Router).createUrlTree(
    ['/calendario/partidas', rota.paramMap.get('id'), 'relatorio'],
    { queryParams: { versao: relatorio } },
  );
}

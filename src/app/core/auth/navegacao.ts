import { NomeDoIcone } from '../../compartilhado/icone';
import { Perfil, TODOS_OS_PERFIS } from './perfis';

export interface ItemDeMenu {
  readonly rota: string;
  readonly rotulo: string;
  readonly icone: NomeDoIcone;
  readonly perfis: readonly Perfil[];
  /** Só fica destacado na própria rota, não nas de baixo (ex.: /fontes e /fontes/catalogo). */
  readonly exato?: boolean;
}

/** Itens do menu principal. A rota correspondente deve usar o mesmo conjunto de perfis no guard. */
export const MENU: readonly ItemDeMenu[] = [
  { rota: '/inicio', rotulo: 'Início', icone: 'inicio', perfis: TODOS_OS_PERFIS },
  { rota: '/elenco', rotulo: 'Elenco', icone: 'elenco', perfis: TODOS_OS_PERFIS },
  { rota: '/tatica', rotulo: 'Tática', icone: 'tatica', perfis: TODOS_OS_PERFIS },
  { rota: '/disciplina', rotulo: 'Disciplina', icone: 'cartao', perfis: TODOS_OS_PERFIS },
  {
    rota: '/carga',
    rotulo: 'Carga',
    icone: 'carga',
    perfis: ['GESTOR', 'PREPARACAO_FISICA', 'COMISSAO_TECNICA'],
  },
  { rota: '/departamento-medico', rotulo: 'Dep. médico', icone: 'medico', perfis: ['MEDICO'] },
  { rota: '/calendario', rotulo: 'Calendário', icone: 'calendario', perfis: TODOS_OS_PERFIS },
  {
    rota: '/fontes/catalogo',
    rotulo: 'Catálogo de fontes',
    icone: 'arquivar',
    perfis: ['GESTOR', 'ANALISTA'],
  },
  {
    rota: '/fontes',
    rotulo: 'Saúde das fontes',
    icone: 'fonte',
    perfis: ['GESTOR', 'ANALISTA'],
    exato: true,
  },
  {
    rota: '/importacao',
    rotulo: 'Revisão de nomes',
    icone: 'ligacao',
    perfis: ['GESTOR', 'ANALISTA'],
  },
  {
    rota: '/fatos',
    rotulo: 'Fatos verificados',
    icone: 'verificado',
    perfis: ['GESTOR', 'ANALISTA'],
  },
  { rota: '/clube', rotulo: 'Clube', icone: 'clube', perfis: ['GESTOR'] },
  { rota: '/usuarios', rotulo: 'Usuários', icone: 'usuarios', perfis: ['GESTOR'] },
  {
    rota: '/dados-pessoais',
    rotulo: 'Dados pessoais',
    icone: 'cadeado',
    perfis: ['GESTOR', 'MEDICO'],
  },
  {
    rota: '/departamento-medico/acessos',
    rotulo: 'Acessos médicos',
    icone: 'historico',
    perfis: ['GESTOR'],
  },
];

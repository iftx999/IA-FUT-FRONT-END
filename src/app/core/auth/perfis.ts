import { UsuarioResposta } from '../../api/models';

export type Perfil = UsuarioResposta['perfil'];

export const TODOS_OS_PERFIS: readonly Perfil[] = [
  'GESTOR',
  'COMISSAO_TECNICA',
  'PREPARACAO_FISICA',
  'MEDICO',
  'ANALISTA',
];

/** Nome do perfil como aparece na tela. */
export const ROTULO_PERFIL: Record<Perfil, string> = {
  GESTOR: 'Gestor',
  COMISSAO_TECNICA: 'Comissão técnica',
  PREPARACAO_FISICA: 'Preparação física',
  MEDICO: 'Médico',
  ANALISTA: 'Analista',
};

/** Iniciais para avatar: primeira letra do primeiro e do último nome. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return '?';
  }
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (partes[0][0] + ultima).toUpperCase();
}

/**
 * Tela inicial de cada perfil após o login. Enquanto os módulos de cada perfil não existem, todos
 * caem no início; cada tarefa que criar o módulo do perfil atualiza esta tabela.
 */
const ROTA_INICIAL_POR_PERFIL: Record<Perfil, string> = {
  GESTOR: '/inicio',
  COMISSAO_TECNICA: '/inicio',
  PREPARACAO_FISICA: '/carga',
  MEDICO: '/departamento-medico',
  ANALISTA: '/inicio',
};

export function rotaInicial(perfil: Perfil | null): string {
  return perfil ? ROTA_INICIAL_POR_PERFIL[perfil] : '/login';
}

/** Aceita só caminhos internos, para o parâmetro "retorno" não virar redirecionamento aberto. */
export function destinoSeguro(retorno: string | null | undefined): string | null {
  if (!retorno || !retorno.startsWith('/') || retorno.startsWith('//') || retorno.includes('\\')) {
    return null;
  }
  return retorno.startsWith('/login') ? null : retorno;
}

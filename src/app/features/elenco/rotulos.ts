import { AtletaResposta } from '../../api/models';

export type Posicao = AtletaResposta['posicao'];
export type StatusAtleta = AtletaResposta['status'];

/** Rótulo e sigla (a sigla aparece na "chapa" da posição, como numeração de camisa). */
/** Setor do campo, para agrupar o elenco na tela (apresentação). */
export type Setor = 'GOLEIROS' | 'DEFESA' | 'MEIO' | 'ATAQUE';

export const SETORES: readonly { valor: Setor; rotulo: string }[] = [
  { valor: 'GOLEIROS', rotulo: 'Goleiros' },
  { valor: 'DEFESA', rotulo: 'Defensores' },
  { valor: 'MEIO', rotulo: 'Meio-campistas' },
  { valor: 'ATAQUE', rotulo: 'Atacantes' },
];

export const POSICOES: readonly {
  valor: Posicao;
  rotulo: string;
  sigla: string;
  setor: Setor;
}[] = [
  { valor: 'GOLEIRO', rotulo: 'Goleiro', sigla: 'GOL', setor: 'GOLEIROS' },
  { valor: 'LATERAL_DIREITO', rotulo: 'Lateral direito', sigla: 'LD', setor: 'DEFESA' },
  { valor: 'LATERAL_ESQUERDO', rotulo: 'Lateral esquerdo', sigla: 'LE', setor: 'DEFESA' },
  { valor: 'ZAGUEIRO', rotulo: 'Zagueiro', sigla: 'ZAG', setor: 'DEFESA' },
  { valor: 'VOLANTE', rotulo: 'Volante', sigla: 'VOL', setor: 'MEIO' },
  { valor: 'MEIO_CAMPO', rotulo: 'Meio-campo', sigla: 'MC', setor: 'MEIO' },
  { valor: 'MEIA_ATACANTE', rotulo: 'Meia atacante', sigla: 'MEI', setor: 'MEIO' },
  { valor: 'PONTA_ESQUERDA', rotulo: 'Ponta esquerda', sigla: 'PE', setor: 'ATAQUE' },
  { valor: 'PONTA_DIREITA', rotulo: 'Ponta direita', sigla: 'PD', setor: 'ATAQUE' },
  { valor: 'CENTROAVANTE', rotulo: 'Centroavante', sigla: 'CA', setor: 'ATAQUE' },
];

/**
 * Agrupamento visual dos status (só apresentação, não é regra de negócio):
 * bom = disponível, atencao = disponível com ressalva, critico = indisponível.
 */
export type GrupoDeStatus = 'bom' | 'atencao' | 'critico';

export const STATUS: readonly { valor: StatusAtleta; rotulo: string; grupo: GrupoDeStatus }[] = [
  { valor: 'APTO', rotulo: 'Apto', grupo: 'bom' },
  { valor: 'PENDURADO', rotulo: 'Pendurado', grupo: 'atencao' },
  { valor: 'EM_RETORNO', rotulo: 'Em retorno', grupo: 'atencao' },
  { valor: 'SUSPENSO', rotulo: 'Suspenso', grupo: 'critico' },
  { valor: 'LESIONADO', rotulo: 'Lesionado', grupo: 'critico' },
];

export function rotuloPosicao(posicao: Posicao): string {
  return POSICOES.find((p) => p.valor === posicao)?.rotulo ?? posicao;
}

export function setorDa(posicao: Posicao): Setor {
  return POSICOES.find((p) => p.valor === posicao)?.setor ?? 'MEIO';
}

export function siglaPosicao(posicao: Posicao): string {
  return POSICOES.find((p) => p.valor === posicao)?.sigla ?? '?';
}

export function status(valor: StatusAtleta): { rotulo: string; grupo: GrupoDeStatus } {
  return STATUS.find((s) => s.valor === valor) ?? { rotulo: valor, grupo: 'atencao' };
}

/** Data de hoje (fuso do navegador) no formato ISO, para comparar com datas da API. */
export function hojeIso(agora = new Date()): string {
  const d = new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 10);
}

/** Idade completa em anos a partir de uma data ISO (aaaa-mm-dd). */
export function idade(nascimento: string, hoje = hojeIso()): number {
  const [an, mn, dn] = nascimento.split('-').map(Number);
  const [ah, mh, dh] = hoje.split('-').map(Number);
  return ah - an - (mh < mn || (mh === mn && dh < dn) ? 1 : 0);
}

/** dd/mm/aaaa a partir de aaaa-mm-dd, sem passar por Date (evita erro de fuso). */
export function dataBr(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

import { CartaoResposta, SituacaoDisciplinarResposta } from '../../api/models';

export type EstadoDisciplinar = SituacaoDisciplinarResposta['estado'];
export type TipoCartao = CartaoResposta['tipo'];

/** Perfis que lançam e removem cartões (o back confere de novo). */
export const EDITORES_DE_CARTOES = ['GESTOR', 'COMISSAO_TECNICA'] as const;

export const ESTADOS: Record<
  EstadoDisciplinar,
  { rotulo: string; grupo: 'neutro' | 'atencao' | 'critico' }
> = {
  REGULAR: { rotulo: 'Regular', grupo: 'neutro' },
  PENDURADO: { rotulo: 'Pendurado', grupo: 'atencao' },
  SUSPENSO: { rotulo: 'Suspenso', grupo: 'critico' },
};

export const TIPOS_DE_CARTAO: readonly { valor: TipoCartao; rotulo: string }[] = [
  { valor: 'AMARELO', rotulo: 'Amarelo' },
  { valor: 'VERMELHO', rotulo: 'Vermelho' },
];

export function rotuloCartao(tipo: TipoCartao): string {
  return tipo === 'AMARELO' ? 'Cartão amarelo' : 'Cartão vermelho';
}

/** "12'" ou vazio quando o minuto não foi informado. */
export function rotuloMinuto(minuto: number | null): string {
  return minuto === null ? '' : `${minuto}'`;
}

/** Texto da suspensão pendente: "1 jogo" ou "2 jogos". */
export function rotuloJogos(jogos: number): string {
  return `${jogos} ${jogos === 1 ? 'jogo' : 'jogos'}`;
}

/**
 * Marcadores do acúmulo de amarelos até a suspensão (true = amarelo já recebido). Só apresentação:
 * quem decide é o back. Com limite grande, a tela mostra a fração em texto.
 */
export function marcadoresDeAcumulo(acumulados: number, limite: number): boolean[] {
  return Array.from({ length: limite }, (_, i) => i < acumulados);
}

export const LIMITE_PARA_MARCADORES = 6;

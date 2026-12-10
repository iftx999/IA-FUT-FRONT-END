import { PartidaResposta } from '../../api/models';

export type SituacaoPartida = PartidaResposta['situacao'];
export type TipoCompeticao = 'PONTOS_CORRIDOS' | 'MATA_MATA';

export const SITUACOES: readonly { valor: SituacaoPartida; rotulo: string }[] = [
  { valor: 'AGENDADA', rotulo: 'Agendada' },
  { valor: 'EM_ANDAMENTO', rotulo: 'Em andamento' },
  { valor: 'ENCERRADA', rotulo: 'Encerrada' },
  { valor: 'ADIADA', rotulo: 'Adiada' },
];

export const TIPOS_DE_COMPETICAO: readonly { valor: TipoCompeticao; rotulo: string }[] = [
  { valor: 'PONTOS_CORRIDOS', rotulo: 'Pontos corridos' },
  { valor: 'MATA_MATA', rotulo: 'Mata-mata' },
];

export function rotuloSituacao(situacao: SituacaoPartida): string {
  return SITUACOES.find((s) => s.valor === situacao)?.rotulo ?? situacao;
}

export function rotuloTipo(tipo: TipoCompeticao): string {
  return TIPOS_DE_COMPETICAO.find((t) => t.valor === tipo)?.rotulo ?? tipo;
}

/** A situação admite placar (o back exige placar em ENCERRADA e recusa em AGENDADA e ADIADA). */
export function admitePlacar(situacao: SituacaoPartida): boolean {
  return situacao === 'EM_ANDAMENTO' || situacao === 'ENCERRADA';
}

/** "Rodada 5" ou a descrição dada (ex.: "Final"). */
export function rotuloRodada(rodada: { numero: number; descricao: string | null }): string {
  return rodada.descricao ?? `Rodada ${rodada.numero}`;
}

export type Desfecho = 'vitoria' | 'empate' | 'derrota';

/** Resultado de uma partida encerrada do ponto de vista do time do clube; null se não se aplica. */
export function desfechoPara(
  partida: PartidaResposta,
  timeDoClube: string | null,
): Desfecho | null {
  const { golsMandante: m, golsVisitante: v } = partida;
  if (partida.situacao !== 'ENCERRADA' || m === null || v === null || !timeDoClube) {
    return null;
  }
  const lado =
    partida.mandante.id === timeDoClube ? 1 : partida.visitante.id === timeDoClube ? -1 : 0;
  if (lado === 0) return null;
  const saldo = (m - v) * lado;
  return saldo > 0 ? 'vitoria' : saldo < 0 ? 'derrota' : 'empate';
}

export const ROTULO_DESFECHO: Record<Desfecho, string> = {
  vitoria: 'Vitória',
  empate: 'Empate',
  derrota: 'Derrota',
};

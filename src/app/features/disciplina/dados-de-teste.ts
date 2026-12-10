import { CartaoResposta, SituacaoDisciplinarResposta } from '../../api/models';
import { partida } from '../calendario/dados-de-teste';

export const VOLANTE = { id: 'a1', nome: 'João Pedro', posicao: 'VOLANTE' as const };
export const ZAGUEIRO = { id: 'a2', nome: 'Caio Lima', posicao: 'ZAGUEIRO' as const };

export function situacao(
  dados: Partial<SituacaoDisciplinarResposta> = {},
): SituacaoDisciplinarResposta {
  return {
    atleta: VOLANTE,
    competicaoId: 'liga',
    competicaoNome: 'Brasileirão Série A',
    amarelos: 0,
    amarelosAcumulados: 0,
    amarelosParaSuspensao: 3,
    vermelhos: 0,
    jogosDeSuspensao: 0,
    estado: 'REGULAR',
    ...dados,
  };
}

export function cartao(dados: Partial<CartaoResposta> = {}): CartaoResposta {
  return {
    id: 'k1',
    atleta: VOLANTE,
    partida: partida({ situacao: 'ENCERRADA', golsMandante: 1, golsVisitante: 0 }),
    tipo: 'AMARELO',
    minuto: 33,
    ...dados,
  };
}

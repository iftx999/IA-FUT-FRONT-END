import { ClubeResposta, CompeticaoResposta, PartidaResposta } from '../../api/models';

export const CLUBE: ClubeResposta = {
  id: 'c1',
  nome: 'Clube Local',
  serie: 'A',
  time: { id: 'nosso', nome: 'Clube Local', sigla: 'LOC' },
  corPrimaria: null,
  corSecundaria: null,
  escudoAtualizadoEm: null,
};

export const LIGA: CompeticaoResposta = {
  id: 'liga',
  nome: 'Brasileirão Série A',
  serie: 'A',
  temporada: 2027,
  tipo: 'PONTOS_CORRIDOS',
  amarelosParaSuspensao: 3,
  jogosPorVermelho: 1,
  zerarAmarelosNaRodada: null,
};

export function pagina<T>(itens: T[]) {
  return { itens, pagina: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 };
}

export function partida(dados: Partial<PartidaResposta> = {}): PartidaResposta {
  return {
    id: 'p1',
    competicao: { id: LIGA.id, nome: LIGA.nome },
    rodada: { numero: 5, descricao: null },
    dataHora: '2027-04-18T19:00:00Z',
    mandante: CLUBE.time,
    visitante: { id: 'fla', nome: 'Flamengo', sigla: 'FLA' },
    situacao: 'AGENDADA',
    golsMandante: null,
    golsVisitante: null,
    resultadoManual: false,
    ...dados,
  };
}

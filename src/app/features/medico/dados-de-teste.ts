import { LesaoResposta } from '../../api/models';

export function lesao(dados: Partial<LesaoResposta> = {}): LesaoResposta {
  return {
    id: 'l1',
    atleta: { id: 'a1', nome: 'João Pedro', posicao: 'VOLANTE' },
    tipo: 'Lesão muscular grau 1',
    data: '2026-12-01',
    previsaoRetorno: '2026-12-20',
    situacao: 'ATIVA',
    liberadaEm: null,
    tratamentos: [],
    ...dados,
  };
}

export function pagina<T>(itens: T[]) {
  return { itens, pagina: 0, tamanho: 100, totalItens: itens.length, totalPaginas: 1 };
}

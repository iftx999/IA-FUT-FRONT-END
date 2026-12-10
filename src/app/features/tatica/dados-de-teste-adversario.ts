import { EscalacaoProvavel, JogadorProvavel, Linha } from './adversario-em-campo';

const LINHAS: [Linha, number][] = [
  ['GOLEIRO', 1],
  ['DEFESA', 4],
  ['MEIO', 3],
  ['ATAQUE', 3],
];

function titular(nome: string, posicao: Linha, x: number, y: number): JogadorProvavel {
  return {
    nome,
    posicao,
    x,
    y,
    selo: 'NAO_CONFIRMADO',
    rotuloDoSelo: 'Não confirmado',
    status: null,
    seloDoStatus: null,
    cartoes: null,
    cartoesSemDado: 'As fontes cobrem os cartões de 1 dos 3 jogos do adversário na competição',
    jogosComoTitular: 1,
    jogosComEscalacao: 1,
    observacao: null,
    origens: [{ tipo: 'FATO', id: 'f1' }],
  };
}

/** Escalação provável de histórico, em 4-3-3, com 11 titulares "Rival 1" a "Rival 11". */
export function escalacaoProvavel(parcial: Partial<EscalacaoProvavel> = {}): EscalacaoProvavel {
  let n = 0;
  return {
    partidaId: 'p1',
    adversarioId: 't2',
    adversarioNome: 'Rival FC',
    base: 'HISTORICO',
    formacao: '4-3-3',
    semDado: null,
    titulares: LINHAS.flatMap(([linha, quantos], l) =>
      Array.from({ length: quantos }, (_, i) =>
        titular(`Rival ${++n}`, linha, 50 + i * 10, 6 + l * 25),
      ),
    ),
    reservas: [titular('Reserva 1', 'MEIO', 0, 0)],
    fora: [],
    ultimoJogo: {
      partidaId: 'p0',
      dataHora: '2027-04-10T19:00:00Z',
      formacao: '4-3-3',
      entraram: [],
      sairam: [],
    },
    origens: [{ tipo: 'FATO', id: 'f1' }],
    fatos: [
      {
        id: 'f1',
        tipo: 'ESCALACAO',
        descricao: 'Escalação do Rival FC (4-3-3) em Rival FC x Outro',
        fonte: 'API de teste',
        tipoDaFonte: 'API_ESPORTIVA',
        url: null,
        coletadoEm: '2027-04-10T22:00:00Z',
        selo: 'NAO_CONFIRMADO',
        rotuloDoSelo: 'Não confirmado',
      },
    ],
    ...parcial,
  };
}

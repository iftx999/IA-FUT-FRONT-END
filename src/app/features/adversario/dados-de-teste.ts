import { VersaoDoDossieResposta } from '../../api/models';
import { Dossie } from './rotulos';

const SEM_MINUTOS = 'As fontes do clube não entregam os minutos dos jogadores do adversário';

/** Dossiê como o back-end devolve: 3 jogos (V, E, D do mais antigo), 4-3-3 e um lesionado. */
export function dossie(dados: Partial<Dossie> = {}): Dossie {
  const semDado = (motivo: string) => ({ valor: null, semDado: motivo, origens: [] });
  return {
    id: 'd2',
    versao: 2,
    geradoEm: '2027-04-17T12:00:00Z',
    formato: 1,
    partidaId: 'p1',
    competicaoId: 'liga',
    adversarioId: 'fla',
    adversarioNome: 'Flamengo',
    bolaParada: {
      penaltis: {
        valor: {
          cobrancas: 3,
          convertidas: 2,
          cobradores: [
            { nome: 'Pedro', cobrancas: 2, convertidas: 2, fatos: ['p1', 'p2'] },
            { nome: 'Arrascaeta', cobrancas: 1, convertidas: 0, fatos: ['p3'] },
          ],
        },
        semDado: null,
        origens: [
          { tipo: 'PARTIDA', id: 'j3' },
          { tipo: 'PARTIDA', id: 'j1' },
          { tipo: 'FATO', id: 'p1' },
          { tipo: 'FATO', id: 'p2' },
          { tipo: 'FATO', id: 'p3' },
        ],
      },
      faltas: semDado('As fontes do clube não entregam as cobranças de falta do adversário'),
      escanteios: semDado('As fontes do clube não entregam quem cobra os escanteios do adversário'),
    },
    referenciaEm: '2027-04-18T19:00:00Z',
    forma: {
      valor: [
        jogo('j3', '2027-04-12T19:00:00Z', true, 'Vasco', 0, 3, 'DERROTA'),
        jogo('j2', '2027-04-05T19:00:00Z', false, 'Clube Local', 1, 1, 'EMPATE'),
        jogo('j1', '2027-03-29T19:00:00Z', true, 'Vasco', 2, 0, 'VITORIA'),
      ],
      semDado: null,
      origens: [
        { tipo: 'PARTIDA', id: 'j3' },
        { tipo: 'PARTIDA', id: 'j2' },
        { tipo: 'PARTIDA', id: 'j1' },
        { tipo: 'FATO', id: 'f9' },
      ],
    },
    geral: {
      valor: numeros(3, 1, 1, 1, 3, 4, 1.0, 1.33),
      semDado: null,
      origens: [{ tipo: 'PARTIDA', id: 'j1' }],
    },
    comoMandante: {
      valor: numeros(2, 1, 0, 1, 2, 3, 1.0, 1.5),
      semDado: null,
      origens: [{ tipo: 'PARTIDA', id: 'j1' }],
    },
    comoVisitante: semDado('Nenhum jogo encerrado do adversário como visitante'),
    formacoes: {
      valor: {
        maisUsada: { formacao: '4-3-3', citacoes: 2 },
        variacoes: [{ formacao: '4-2-3-1', citacoes: 1 }],
      },
      semDado: null,
      origens: [
        { tipo: 'FATO', id: 'f1' },
        { tipo: 'FATO', id: 'f2' },
        { tipo: 'FATO', id: 'f3' },
      ],
    },
    maisUtilizados: semDado('As fontes do clube não entregam as escalações do adversário'),
    jogadores: [
      {
        nome: 'Carlos Mendes',
        status: {
          valor: { situacao: 'LESIONADO', selo: 'NAO_CONFIRMADO', rotuloDoSelo: 'Não confirmado' },
          semDado: null,
          origens: [{ tipo: 'FATO', id: 'f4' }],
        },
        minutos: semDado(SEM_MINUTOS),
        participacoesEmGol: semDado('sem gols'),
        cartoes: semDado('sem cartões'),
        formaRecente: semDado('sem forma'),
      },
    ],
    ...dados,
  };
}

export function versao(id: string, numero: number): VersaoDoDossieResposta {
  return {
    id,
    versao: numero,
    geradoEm: '2027-04-17T12:00:00Z',
    adversarioId: 'fla',
    adversarioNome: 'Flamengo',
  };
}

function jogo(
  partidaId: string,
  dataHora: string,
  mandante: boolean,
  oponenteNome: string,
  golsPro: number,
  golsContra: number,
  resultado: 'VITORIA' | 'EMPATE' | 'DERROTA',
) {
  return {
    partidaId,
    dataHora,
    mandante,
    oponenteId: 'o-' + partidaId,
    oponenteNome,
    golsPro,
    golsContra,
    resultado,
  };
}

function numeros(
  jogos: number,
  vitorias: number,
  empates: number,
  derrotas: number,
  golsPro: number,
  golsContra: number,
  mediaGolsPro: number,
  mediaGolsContra: number,
) {
  return { jogos, vitorias, empates, derrotas, golsPro, golsContra, mediaGolsPro, mediaGolsContra };
}

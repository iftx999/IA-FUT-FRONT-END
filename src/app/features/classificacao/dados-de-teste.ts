import { ClassificacaoResposta, LinhaDaClassificacaoResposta } from '../../api/models';

export function linha(
  posicao: number,
  id: string,
  nome: string,
  pontos: number,
  parcial: Partial<LinhaDaClassificacaoResposta> = {},
): LinhaDaClassificacaoResposta {
  return {
    posicao,
    time: { id, nome, sigla: nome.slice(0, 3).toUpperCase() },
    pontos,
    jogos: 6,
    vitorias: 2,
    empates: 3,
    derrotas: 1,
    golsPro: 7,
    golsContra: 3,
    saldo: 4,
    ultimos: ['VITORIA', 'EMPATE', 'DERROTA'],
    ...parcial,
  };
}

export function tabela(parcial: Partial<ClassificacaoResposta> = {}): ClassificacaoResposta {
  return {
    competicaoId: 'c1',
    linhas: [
      linha(1, 't1', 'Alvorada', 9),
      linha(2, 't2', 'Cruzeiro do Vale', 9),
      linha(3, 't3', 'Bandeirantes', 8),
      linha(4, 't4', 'Dragões', 5, { saldo: -7 }),
    ],
    criterios: [
      { criterio: 'VITORIAS', rotulo: 'Vitórias' },
      { criterio: 'SALDO_DE_GOLS', rotulo: 'Saldo de gols' },
    ],
    zonas: [
      { inicio: 1, fim: 1, nome: 'Campeão', cor: 'PRINCIPAL' },
      { inicio: 4, fim: 4, nome: 'Rebaixamento', cor: 'PERIGO' },
    ],
    timeDoClubeId: 't1',
    proximoAdversarioId: 't3',
    proximaPartidaId: 'p9',
    rodadas: [1, 2, 3, 4, 5, 6],
    mando: 'GERAL',
    ateRodada: null,
    ...parcial,
  };
}

export const COMPETICOES = [
  {
    id: 'c1',
    nome: 'Brasileirão Série A',
    serie: 'A' as const,
    temporada: 2026,
    tipo: 'PONTOS_CORRIDOS' as const,
    amarelosParaSuspensao: 3,
    jogosPorVermelho: 1,
    zerarAmarelosNaRodada: null,
  },
  {
    id: 'c2',
    nome: 'Copa do Brasil',
    serie: null,
    temporada: 2026,
    tipo: 'MATA_MATA' as const,
    amarelosParaSuspensao: 3,
    jogosPorVermelho: 1,
    zerarAmarelosNaRodada: null,
  },
];

import type {
  ComparacaoDeRelatoriosResposta,
  FontesDoRelatorioResposta,
  RelatorioDoAdversarioResposta,
  VersaoDoRelatorioResposta,
} from '../../api/models';

/** Relatório de exemplo (T028): lesão da imprensa, escalação, desempenho de partidas e um "sem dado". */
export function relatorio(id = 'r2', versao = 2): RelatorioDoAdversarioResposta {
  return {
    id,
    versao,
    partidaId: 'p1',
    adversarioId: 't2',
    adversarioNome: 'Flamengo',
    dossieId: 'd2',
    dossieVersao: 2,
    formato: 1,
    geradoEm: '2026-05-10T15:00:00Z',
    modelo: 'simulado',
    versaoPrompt: 'gerar-relatorio@v4',
    tentativas: 1,
    paragrafosRemovidos: 0,
    fatosCitados: ['f1', 'f2'],
    itens: [
      {
        id: 'L1',
        secao: 'LESOES',
        tipo: null,
        descricao: 'Adversário: Carlos Mendes está lesionado.',
        selo: 'NAO_CONFIRMADO',
        rotuloDoSelo: 'Não confirmado',
        origens: [{ tipo: 'FATO', id: 'f1' }],
      },
      {
        id: 'E1',
        secao: 'ESCALACAO',
        tipo: null,
        descricao: 'Formação mais citada pelas fontes: 4-4-2 (1 citação).',
        selo: 'IMPRENSA',
        rotuloDoSelo: 'Imprensa',
        origens: [{ tipo: 'FATO', id: 'f2' }],
      },
      {
        id: 'J1',
        secao: 'COMO_JOGA',
        tipo: null,
        descricao: 'Na competição: 3 jogos, 1 vitória.',
        selo: 'CONFIRMADO_OFICIAL',
        rotuloDoSelo: 'Confirmado oficial',
        origens: [{ tipo: 'PARTIDA', id: 'p0' }],
      },
    ],
    secoes: [
      {
        codigo: 'CARTOES',
        titulo: 'Cartões',
        afirmacoes: [],
        semDado: ['Pendurados do adversário: sem dado.'],
      },
      {
        codigo: 'LESOES',
        titulo: 'Lesões e desfalques',
        afirmacoes: [
          {
            texto: 'Carlos Mendes deve desfalcar o rival.',
            itens: ['L1'],
            selo: 'NAO_CONFIRMADO',
            rotuloDoSelo: 'Não confirmado',
          },
        ],
        semDado: [],
      },
      {
        codigo: 'ESCALACAO',
        titulo: 'Possíveis escalações',
        afirmacoes: [
          {
            texto: 'O rival deve ir de 4-4-2.',
            itens: ['E1'],
            selo: 'IMPRENSA',
            rotuloDoSelo: 'Imprensa',
          },
        ],
        semDado: [],
      },
      {
        codigo: 'COMO_JOGA',
        titulo: 'Como joga',
        afirmacoes: [
          {
            texto: 'Venceu uma de três.',
            itens: ['J1', 'L1'],
            selo: 'NAO_CONFIRMADO',
            rotuloDoSelo: 'Não confirmado',
          },
        ],
        semDado: [],
      },
    ],
  };
}

/** O mesmo relatório com o cruzamento (T030): um risco e uma vantagem, duas sugestões. */
export function comCruzamento(): RelatorioDoAdversarioResposta {
  const r = relatorio();
  const item = (id: string, tipo: 'RISCO' | 'VANTAGEM', descricao: string, atleta?: string) => ({
    id,
    secao: 'CRUZAMENTO' as const,
    tipo,
    descricao,
    selo: 'CONFIRMADO_OFICIAL' as const,
    rotuloDoSelo: 'Confirmado oficial',
    origens: [
      atleta ? { tipo: 'ATLETA' as const, id: atleta } : { tipo: 'FATO' as const, id: 'f1' },
    ],
  });
  const sugestao = (texto: string, itens: string[]) => ({
    texto,
    itens,
    selo: 'CONFIRMADO_OFICIAL' as const,
    rotuloDoSelo: 'Confirmado oficial',
  });
  return {
    ...r,
    itens: [
      ...r.itens,
      item('X1', 'RISCO', 'Seu time: Marcos Lima (zagueiro) está lesionado.', 'a1'),
      item('X2', 'VANTAGEM', 'Davi enfrenta Ivo, que entra no lugar de Caio.'),
    ],
    secoes: [
      ...r.secoes,
      {
        codigo: 'CRUZAMENTO',
        titulo: 'Cruzamento com o seu time',
        afirmacoes: [
          sugestao('Sem Marcos Lima, atenção ao lado de Ivo.', ['X2', 'X1']),
          sugestao('Davi pode explorar o lado de Ivo.', ['X2']),
        ],
        semDado: [],
      },
    ],
  };
}

export function versaoDoRelatorio(id: string, versao: number): VersaoDoRelatorioResposta {
  return {
    id,
    versao,
    adversarioNome: 'Flamengo',
    dossieId: 'd' + versao,
    dossieVersao: versao,
    geradoEm: '2026-05-10T15:00:00Z',
  };
}

export function fontes(): FontesDoRelatorioResposta {
  return {
    fatos: [
      {
        id: 'f1',
        tipo: 'LESAO_INFORMADA',
        descricao: 'Carlos Mendes lesionado',
        fonte: 'Jornal A',
        tipoDaFonte: 'IMPRENSA',
        url: 'https://jornal.teste/materia/1',
        coletadoEm: '2026-05-09T12:00:00Z',
        selo: 'NAO_CONFIRMADO',
        rotuloDoSelo: 'Não confirmado',
      },
      {
        id: 'f2',
        tipo: 'PROVAVEL_ESCALACAO',
        descricao: 'Provável escalação: 4-4-2',
        fonte: 'Portal B',
        tipoDaFonte: 'IMPRENSA',
        url: null,
        coletadoEm: '2026-05-09T13:00:00Z',
        selo: 'IMPRENSA',
        rotuloDoSelo: 'Imprensa',
      },
    ],
    partidas: [
      {
        id: 'p0',
        dataHora: '2026-05-03T19:00:00Z',
        mandante: 'Flamengo',
        visitante: 'Vasco',
        golsMandante: 2,
        golsVisitante: 1,
        resultadoManual: false,
      },
    ],
    atletas: [],
  };
}

/** Da versão 1 para a 2: a formação mudou e o pendurado do adversário virou "sem dado". */
export function comparacao(): ComparacaoDeRelatoriosResposta {
  return {
    id: 'r2',
    versao: 2,
    anteriorId: 'r1',
    anteriorVersao: 1,
    mudancas: [
      {
        secao: 'CARTOES',
        tipo: 'NOVO',
        texto: 'Pendurados do adversário: sem dado.',
        anterior: null,
        seloAntes: null,
        seloAgora: null,
        frase: 'Cartões, novo: Pendurados do adversário: sem dado.',
      },
      {
        secao: 'ESCALACAO',
        tipo: 'MUDOU',
        texto: 'Formação mais citada pelas fontes: 4-4-2 (1 citação).',
        anterior: 'Formação mais citada pelas fontes: 4-3-3 (1 citação).',
        seloAntes: 'NAO_CONFIRMADO',
        seloAgora: 'IMPRENSA',
        frase: 'Possíveis escalações, agora: Formação mais citada pelas fontes: 4-4-2 (1 citação).',
      },
      {
        secao: 'LESOES',
        tipo: 'SAIU',
        texto: 'Adversário: Tiago Rocha está suspenso.',
        anterior: null,
        seloAntes: null,
        seloAgora: null,
        frase: 'Lesões e desfalques, saiu: Adversário: Tiago Rocha está suspenso.',
      },
    ],
  };
}

import type {
  DesempenhoResposta,
  DossieDoAdversarioResposta,
  EscanteiosResposta,
  FaltasResposta,
  FormacoesResposta,
  JogadorResposta,
  PenaltisResposta,
  StatusResposta,
} from '../../api/models';

/** O gerador do cliente perde o "| null" de objeto anulável: devolvemos aqui (como na T036). */
type Anulavel<T extends { valor: unknown }> = Omit<T, 'valor'> & { valor: T['valor'] | null };

export type MetricaDeDesempenho = Anulavel<DesempenhoResposta>;
export type Jogador = Omit<JogadorResposta, 'status'> & { status: Anulavel<StatusResposta> };
export interface BolaParada {
  penaltis: Anulavel<PenaltisResposta>;
  faltas: FaltasResposta;
  escanteios: Anulavel<EscanteiosResposta>;
}
export type Dossie = Omit<
  DossieDoAdversarioResposta,
  'geral' | 'comoMandante' | 'comoVisitante' | 'formacoes' | 'jogadores' | 'bolaParada'
> & {
  geral: MetricaDeDesempenho;
  comoMandante: MetricaDeDesempenho;
  comoVisitante: MetricaDeDesempenho;
  formacoes: Anulavel<FormacoesResposta>;
  jogadores: Jogador[];
  bolaParada: BolaParada;
};
export type CobradorDePenalti = NonNullable<BolaParada['penaltis']['valor']>['cobradores'][number];
export type Jogo = NonNullable<Dossie['forma']['valor']>[number];
export type Resultado = Jogo['resultado'];
export type Numeros = NonNullable<MetricaDeDesempenho['valor']>;
export type SituacaoDoJogador = NonNullable<Jogador['status']['valor']>['situacao'];
export type Selo = NonNullable<Jogador['status']['valor']>['selo'];
export type Origem = Dossie['forma']['origens'][number];

/** Quem gera e lê o dossiê (igual ao back-end). */
export const LEITORES_DO_DOSSIE = ['GESTOR', 'COMISSAO_TECNICA', 'ANALISTA'] as const;

export const LETRA: Record<Resultado, string> = { VITORIA: 'V', EMPATE: 'E', DERROTA: 'D' };
export const ROTULO_RESULTADO: Record<Resultado, string> = {
  VITORIA: 'Vitória',
  EMPATE: 'Empate',
  DERROTA: 'Derrota',
};

export const ROTULO_SITUACAO: Record<SituacaoDoJogador, string> = {
  LESIONADO: 'Lesionado',
  SUSPENSO: 'Suspenso',
  DISPONIVEL: 'Disponível',
  INCERTO: 'Incerto',
};

/** Cor fixa de status: o tema do clube não altera. */
export const GRUPO_SITUACAO: Record<SituacaoDoJogador, 'bom' | 'atencao' | 'critico' | 'neutro'> = {
  LESIONADO: 'critico',
  SUSPENSO: 'critico',
  DISPONIVEL: 'bom',
  INCERTO: 'atencao',
};

export const GRUPO_SELO: Record<Selo, 'bom' | 'neutro' | 'atencao'> = {
  CONFIRMADO_OFICIAL: 'bom',
  IMPRENSA: 'neutro',
  NAO_CONFIRMADO: 'atencao',
};

/** "3 partidas e 2 fatos"; vazio quando a métrica não tem origem. */
export function resumoDasOrigens(origens: readonly Origem[]): string {
  const partidas = origens.filter((o) => o.tipo === 'PARTIDA').length;
  const fatos = origens.filter((o) => o.tipo === 'FATO').length;
  const partes = [
    partidas ? `${partidas} ${partidas === 1 ? 'partida' : 'partidas'}` : '',
    fatos ? `${fatos} ${fatos === 1 ? 'fato verificado' : 'fatos verificados'}` : '',
  ].filter((p) => p);
  return partes.join(' e ');
}

/** Largura (%) de cada faixa da barra V-E-D. */
export function faixasDoResultado(
  n: Numeros,
): { resultado: Resultado; total: number; pct: number }[] {
  return (
    [
      ['VITORIA', n.vitorias],
      ['EMPATE', n.empates],
      ['DERROTA', n.derrotas],
    ] as const
  ).map(([resultado, total]) => ({
    resultado,
    total,
    pct: n.jogos ? (total / n.jogos) * 100 : 0,
  }));
}

/** Saldo de gols com sinal: "+2", "0", "-1". */
export function saldo(n: Numeros): string {
  const s = n.golsPro - n.golsContra;
  return s > 0 ? `+${s}` : `${s}`;
}

/** Média por jogo como o back-end calculou, com duas casas e vírgula: "1,00". */
export function media(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

/** "2 de 3" convertidos; o percentual não é calculado aqui (o dossiê não traz). */
export function conversao(c: { cobrancas: number; convertidas: number }): string {
  return `${c.convertidas} de ${c.cobrancas}`;
}

/** Quem descarta uma sugestão do cruzamento (T030). */
export const DESCARTAM_SUGESTAO = ['GESTOR', 'COMISSAO_TECNICA'] as const;

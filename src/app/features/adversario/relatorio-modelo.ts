import type {
  AfirmacaoResposta,
  DescarteResposta,
  FontesDoRelatorioResposta,
  ItemDoRelatorioResposta,
  MudancaResposta,
  RelatorioDoAdversarioResposta,
} from '../../api/models';
import { dataEHoraLocal } from '../calendario/datas';
import { ROTULO_TIPO_DE_FONTE, momento } from '../fatos/rotulos';

/**
 * Regras da tela do relatório (T028), sem Angular: de onde vem cada afirmação, o que mudou desde a
 * versão comparada e a numeração das fontes no PDF.
 */

export type Relatorio = RelatorioDoAdversarioResposta;
export type SeloDaAfirmacao = AfirmacaoResposta['selo'];
export type TipoDeMudanca = MudancaResposta['tipo'];

/** Uma fonte por trás de uma afirmação, pronta para mostrar. */
export interface FonteDaAfirmacao {
  /** Única no relatório: "FATO:id", "PARTIDA:id", "ATLETA:id". */
  chave: string;
  tipo: 'FATO' | 'PARTIDA' | 'ATLETA';
  titulo: string;
  detalhe: string;
  /** Só a URL pública da fonte; nulo quando não há link (partida, atleta, fonte sem URL). */
  url: string | null;
  /** Selo de hoje (só fato). */
  rotuloDoSelo: string | null;
}

export const LEGENDA_DOS_SELOS: readonly {
  selo: SeloDaAfirmacao;
  rotulo: string;
  explicacao: string;
}[] = [
  {
    selo: 'CONFIRMADO_OFICIAL',
    rotulo: 'Confirmado oficial',
    explicacao: 'Fonte oficial ou registro do próprio clube.',
  },
  {
    selo: 'IMPRENSA',
    rotulo: 'Imprensa',
    explicacao: 'Confirmado por mais de uma fonte da imprensa.',
  },
  {
    selo: 'NAO_CONFIRMADO',
    rotulo: 'Não confirmado',
    explicacao: 'Uma fonte só, ou fontes em conflito, ou placar lançado à mão.',
  },
];

export const GRUPO_DO_SELO: Record<SeloDaAfirmacao, 'bom' | 'neutro' | 'atencao'> = {
  CONFIRMADO_OFICIAL: 'bom',
  IMPRENSA: 'neutro',
  NAO_CONFIRMADO: 'atencao',
};

export const ROTULO_DO_SELO: Record<SeloDaAfirmacao, string> = {
  CONFIRMADO_OFICIAL: 'Confirmado oficial',
  IMPRENSA: 'Imprensa',
  NAO_CONFIRMADO: 'Não confirmado',
};

export const ROTULO_DA_MUDANCA: Record<TipoDeMudanca, string> = {
  NOVO: 'Novo',
  MUDOU: 'Mudou',
  SAIU: 'Saiu',
  SELO: 'Selo mudou',
};

/** "13/05/2026", no horário de Brasília. */
function dia(iso: string): string {
  const [ano, mes, d] = dataEHoraLocal(iso).data.split('-');
  return `${d}/${mes}/${ano}`;
}

/** Todas as fontes do relatório, por chave. Origem sem fonte carregada fica de fora. */
export function indiceDasFontes(
  fontes: FontesDoRelatorioResposta | null,
): Map<string, FonteDaAfirmacao> {
  const indice = new Map<string, FonteDaAfirmacao>();
  if (!fontes) return indice;
  for (const f of fontes.fatos) {
    indice.set(`FATO:${f.id}`, {
      chave: `FATO:${f.id}`,
      tipo: 'FATO',
      titulo: f.descricao,
      detalhe: `${f.fonte} · ${ROTULO_TIPO_DE_FONTE[f.tipoDaFonte]} · coletado em ${momento(f.coletadoEm)}`,
      url: f.url,
      rotuloDoSelo: f.rotuloDoSelo,
    });
  }
  for (const p of fontes.partidas) {
    const placar =
      p.golsMandante === null || p.golsVisitante === null
        ? '×'
        : `${p.golsMandante} × ${p.golsVisitante}`;
    indice.set(`PARTIDA:${p.id}`, {
      chave: `PARTIDA:${p.id}`,
      tipo: 'PARTIDA',
      titulo: `${p.mandante} ${placar} ${p.visitante}`,
      detalhe: `Partida de ${dia(p.dataHora)} · ${
        p.resultadoManual ? 'placar lançado à mão pelo clube' : 'placar das fontes do clube'
      }`,
      url: null,
      rotuloDoSelo: null,
    });
  }
  for (const a of fontes.atletas) {
    indice.set(`ATLETA:${a.id}`, {
      chave: `ATLETA:${a.id}`,
      tipo: 'ATLETA',
      titulo: a.nome,
      detalhe: 'Registro do elenco do clube',
      url: null,
      rotuloDoSelo: null,
    });
  }
  return indice;
}

/** Fontes de uma afirmação, pelos itens que ela cita, sem repetir; fatos primeiro. */
export function fontesDaAfirmacao(
  afirmacao: AfirmacaoResposta,
  itens: ReadonlyMap<string, ItemDoRelatorioResposta>,
  indice: ReadonlyMap<string, FonteDaAfirmacao>,
): FonteDaAfirmacao[] {
  const vistas = new Map<string, FonteDaAfirmacao>();
  for (const id of afirmacao.itens) {
    for (const o of itens.get(id)?.origens ?? []) {
      const fonte = indice.get(`${o.tipo}:${o.id}`);
      if (fonte) vistas.set(fonte.chave, fonte);
    }
  }
  const ordem = { FATO: 0, PARTIDA: 1, ATLETA: 2 };
  return [...vistas.values()].sort((a, b) => ordem[a.tipo] - ordem[b.tipo]);
}

/** Itens citados, por id. */
export function itensPorId(r: Relatorio): Map<string, ItemDoRelatorioResposta> {
  return new Map(r.itens.map((i) => [i.id, i]));
}

/**
 * Numeração das fontes no PDF: na ordem em que aparecem no relatório, cada fonte uma vez.
 * Devolve a lista numerada e o número de cada chave.
 */
export function numerarFontes(
  r: Relatorio,
  indice: ReadonlyMap<string, FonteDaAfirmacao>,
): { lista: (FonteDaAfirmacao & { numero: number })[]; numero: Map<string, number> } {
  const itens = itensPorId(r);
  const numero = new Map<string, number>();
  const lista: (FonteDaAfirmacao & { numero: number })[] = [];
  for (const s of r.secoes) {
    for (const a of s.afirmacoes) {
      for (const f of fontesDaAfirmacao(a, itens, indice)) {
        if (!numero.has(f.chave)) {
          numero.set(f.chave, lista.length + 1);
          lista.push({ ...f, numero: lista.length + 1 });
        }
      }
    }
  }
  return { lista, numero };
}

/**
 * O que mudou numa afirmação, pela mudança dos itens que ela cita (a comparação é pelos itens,
 * não pelo texto do LLM). Nulo quando nada do que ela cita mudou.
 */
export function mudancaDaAfirmacao(
  afirmacao: AfirmacaoResposta,
  itens: ReadonlyMap<string, ItemDoRelatorioResposta>,
  mudancas: readonly MudancaResposta[],
): TipoDeMudanca | null {
  const porTexto = new Map(
    mudancas.filter((m) => m.tipo !== 'SAIU').map((m) => [m.texto, m.tipo] as const),
  );
  const tipos = afirmacao.itens
    .map((id) => itens.get(id)?.descricao)
    .map((d) => (d === undefined ? undefined : porTexto.get(d)))
    .filter((t): t is TipoDeMudanca => t !== undefined);
  if (tipos.length === 0) return null;
  // Mudança de conteúdo pesa mais que só o selo.
  return tipos.find((t) => t !== 'SELO') ?? 'SELO';
}

/** "Sem dado" novo na versão: frase do sistema que não estava na comparada. */
export function semDadoNovo(texto: string, mudancas: readonly MudancaResposta[]): boolean {
  return mudancas.some((m) => m.texto === texto && (m.tipo === 'NOVO' || m.tipo === 'MUDOU'));
}

/** Mudanças por seção, na ordem das seções do relatório. */
export function mudancasPorSecao(
  r: Relatorio,
  mudancas: readonly MudancaResposta[],
): { codigo: string; titulo: string; mudancas: MudancaResposta[] }[] {
  return r.secoes
    .map((s) => ({
      codigo: s.codigo,
      titulo: s.titulo,
      mudancas: mudancas.filter((m) => m.secao === s.codigo),
    }))
    .filter((g) => g.mudancas.length > 0);
}

export type TipoDeItem = NonNullable<ItemDoRelatorioResposta['tipo']>;
export type MotivoDoDescarte = DescarteResposta['motivo'];

/** Do que mais pede decisão para o que menos pede. */
export const TIPOS_DO_CRUZAMENTO: readonly { tipo: TipoDeItem; titulo: string; nada: string }[] = [
  { tipo: 'RISCO', titulo: 'Riscos', nada: 'Nenhum risco nos dados de agora.' },
  {
    tipo: 'ATENCAO',
    titulo: 'Pontos de atenção',
    nada: 'Nada que peça atenção nos dados de agora.',
  },
  { tipo: 'VANTAGEM', titulo: 'Vantagens', nada: 'Nenhuma vantagem nos dados de agora.' },
];

export const MOTIVOS_DO_DESCARTE: readonly { motivo: MotivoDoDescarte; rotulo: string }[] = [
  { motivo: 'NAO_SE_APLICA', rotulo: 'Não se aplica a este jogo' },
  { motivo: 'JA_CONSIDERADA', rotulo: 'Já foi considerada' },
  { motivo: 'POUCO_RELEVANTE', rotulo: 'Pouco relevante' },
  { motivo: 'DADO_ERRADO', rotulo: 'O dado está errado' },
  { motivo: 'OUTRO', rotulo: 'Outro motivo' },
];

/** Sugestão do cruzamento com o seu time (T030), pronta para a tela. */
export interface Sugestao {
  /** Posição na seção do cruzamento: é como a API a identifica. */
  posicao: number;
  afirmacao: AfirmacaoResposta;
  /** Nulo em relatório gerado antes da T030. */
  tipo: TipoDeItem | null;
  fontes: FonteDaAfirmacao[];
  /** Números das fontes no PDF. */
  notas: string;
  mudanca: TipoDeMudanca | null;
  descarte: DescarteResposta | null;
}

/** O tipo de uma sugestão é o mais sério entre os itens do cruzamento que ela cita. */
export function tipoDaSugestao(
  afirmacao: AfirmacaoResposta,
  itens: ReadonlyMap<string, ItemDoRelatorioResposta>,
): TipoDeItem | null {
  const citados = new Set(afirmacao.itens.map((id) => itens.get(id)?.tipo));
  return TIPOS_DO_CRUZAMENTO.find((t) => citados.has(t.tipo))?.tipo ?? null;
}

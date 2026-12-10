import { CatalogoDeFontesResposta, FonteDadosResposta } from '../../api/models';

export type TipoDeFonte = FonteDadosResposta['tipo'];
export type ModoDeUso = FonteDadosResposta['modoDeUso'];
export type QuemAdiciona = CatalogoDeFontesResposta['quemAdiciona'];

export const TIPOS: readonly { valor: TipoDeFonte; rotulo: string; confianca: string }[] = [
  { valor: 'OFICIAL', rotulo: 'Oficial', confianca: 'Alta' },
  { valor: 'API_ESPORTIVA', rotulo: 'API esportiva', confianca: 'Alta' },
  { valor: 'ESTATISTICA_ABERTA', rotulo: 'Estatística aberta', confianca: 'Média' },
  { valor: 'IMPRENSA', rotulo: 'Imprensa', confianca: 'Média a baixa' },
  { valor: 'DEFINIDA_PELO_CLUBE', rotulo: 'Indicada pelo clube', confianca: 'Definida pelo clube' },
];

export const MODOS: readonly { valor: ModoDeUso; rotulo: string }[] = [
  { valor: 'SO_ALERTAR', rotulo: 'Só alertar' },
  { valor: 'ALIMENTA_RELATORIO', rotulo: 'Alimenta o relatório' },
];

export const QUEM_ADICIONA: readonly { valor: QuemAdiciona; rotulo: string }[] = [
  { valor: 'SO_GESTOR', rotulo: 'Só o gestor' },
  { valor: 'GESTOR_E_ANALISTA', rotulo: 'Gestor e analista' },
  { valor: 'TODOS', rotulo: 'Todos os perfis' },
];

export function rotuloTipo(tipo: TipoDeFonte): string {
  return TIPOS.find((t) => t.valor === tipo)?.rotulo ?? tipo;
}

export function rotuloModo(modo: ModoDeUso): string {
  return MODOS.find((m) => m.valor === modo)?.rotulo ?? modo;
}

export function rotuloQuem(quem: QuemAdiciona): string {
  return QUEM_ADICIONA.find((q) => q.valor === quem)?.rotulo ?? quem;
}

/** "0,95" → "95%". */
export function pesoEmPorcentagem(peso: number): string {
  return `${Math.round(peso * 100)}%`;
}

/**
 * "48, 24, 2" ou "1.5; -3" (horas antes do jogo; negativo é depois) → minutos. Nulo se algum valor não é
 * número, é zero ou se repete.
 */
export function horasParaMinutos(texto: string): number[] | null {
  const partes = texto
    .split(/[;,\s]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (partes.length === 0) return null;
  const minutos = partes.map((p) => Math.round(Number(p) * 60));
  if (minutos.some((m) => !Number.isFinite(m) || m === 0)) return null;
  if (new Set(minutos).size !== minutos.length) return null;
  return minutos;
}

/** [2880, 1440, -180] → "48 h e 24 h antes, 3 h depois". */
export function descreverHorarios(minutos: readonly number[]): string {
  const h = (m: number) =>
    `${(Math.abs(m) / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
  const juntar = (xs: string[]) =>
    xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`;
  const antes = minutos.filter((m) => m > 0).map(h);
  const depois = minutos.filter((m) => m < 0).map(h);
  return [
    antes.length ? `${juntar(antes)} antes` : '',
    depois.length ? `${juntar(depois)} depois` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Só o endereço do site, para a lista (a URL inteira fica no título). */
export function site(url: string | null): string {
  if (!url) return 'Sem URL';
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

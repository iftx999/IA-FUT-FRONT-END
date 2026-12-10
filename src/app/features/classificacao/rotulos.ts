import type { ClassificacaoResposta, ZonaResposta } from '../../api/models';

export type Mando = ClassificacaoResposta['mando'];
export type CorDaZona = ZonaResposta['cor'];
export type Resultado = ClassificacaoResposta['linhas'][number]['ultimos'][number];

export const MANDOS: readonly { valor: Mando; rotulo: string }[] = [
  { valor: 'GERAL', rotulo: 'Geral' },
  { valor: 'MANDANTE', rotulo: 'Mandante' },
  { valor: 'VISITANTE', rotulo: 'Visitante' },
];

/**
 * Cores das zonas: as três primeiras saem da cor de destaque do tema do clube; PERIGO é cor de
 * status, fixa.
 */
export const CORES_DA_ZONA: readonly { valor: CorDaZona; rotulo: string; css: string }[] = [
  { valor: 'PRINCIPAL', rotulo: 'Destaque', css: 'var(--gf-destaque)' },
  {
    valor: 'SECUNDARIA',
    rotulo: 'Destaque médio',
    css: 'color-mix(in srgb, var(--gf-destaque) 55%, #fff)',
  },
  {
    valor: 'TERCIARIA',
    rotulo: 'Destaque claro',
    css: 'color-mix(in srgb, var(--gf-destaque) 28%, #fff)',
  },
  { valor: 'PERIGO', rotulo: 'Perigo (vermelho)', css: 'var(--status-critico)' },
];

export function corCss(cor: CorDaZona): string {
  return CORES_DA_ZONA.find((c) => c.valor === cor)?.css ?? 'transparent';
}

export function zonaDa(posicao: number, zonas: readonly ZonaResposta[]): ZonaResposta | null {
  return zonas.find((z) => posicao >= z.inicio && posicao <= z.fim) ?? null;
}

export const LETRA_DO_RESULTADO: Record<Resultado, string> = {
  VITORIA: 'V',
  EMPATE: 'E',
  DERROTA: 'D',
};

export const ROTULO_DO_RESULTADO: Record<Resultado, string> = {
  VITORIA: 'Vitória',
  EMPATE: 'Empate',
  DERROTA: 'Derrota',
};

/** "1º a 4º" ou "17º". */
export function faixa(zona: Pick<ZonaResposta, 'inicio' | 'fim'>): string {
  return zona.inicio === zona.fim ? `${zona.inicio}º` : `${zona.inicio}º a ${zona.fim}º`;
}

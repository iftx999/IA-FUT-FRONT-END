import {
  AtletaDaFonteResposta,
  AtletaDoClubeResposta,
  ElencoDaFonteResposta,
} from '../../api/models';

/** O gerador perde o "| null" dos objetos anuláveis do contrato (noElenco e homonimo). */
export type AtletaDaFonte = Omit<AtletaDaFonteResposta, 'noElenco' | 'homonimo'> & {
  readonly noElenco: AtletaDoClubeResposta | null;
  readonly homonimo: AtletaDoClubeResposta | null;
};

export type ElencoDaFonte = Omit<ElencoDaFonteResposta, 'atletas'> & {
  readonly atletas: AtletaDaFonte[];
};

export type PosicaoGeral = NonNullable<AtletaDaFonteResposta['posicaoGeral']>;

/** Setores como a fonte informa, na ordem do campo; atleta sem posição vai para o fim. */
export const SETORES_DA_FONTE: readonly { valor: PosicaoGeral | null; rotulo: string }[] = [
  { valor: 'GOLEIRO', rotulo: 'Goleiros' },
  { valor: 'DEFENSOR', rotulo: 'Defensores' },
  { valor: 'MEIO_CAMPISTA', rotulo: 'Meio-campistas' },
  { valor: 'ATACANTE', rotulo: 'Atacantes' },
  { valor: null, rotulo: 'Sem posição na fonte' },
];

export type Filtro = 'TODOS' | 'FORA' | 'NO_ELENCO';

export function passaNoFiltro(a: AtletaDaFonte, filtro: Filtro): boolean {
  if (filtro === 'FORA') return a.noElenco === null;
  if (filtro === 'NO_ELENCO') return a.noElenco !== null;
  return true;
}

/** Linhas agrupadas por setor, sem grupos vazios (a ordem dentro do setor é a da API). */
export function porSetor(
  atletas: readonly AtletaDaFonte[],
  filtro: Filtro,
): { rotulo: string; atletas: AtletaDaFonte[] }[] {
  return SETORES_DA_FONTE.map((s) => ({
    rotulo: s.rotulo,
    atletas: atletas.filter((a) => a.posicaoGeral === s.valor && passaNoFiltro(a, filtro)),
  })).filter((g) => g.atletas.length > 0);
}

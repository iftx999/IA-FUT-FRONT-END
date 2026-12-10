import type {
  EscalacaoProvavelResposta,
  JogadorForaResposta,
  JogadorProvavelResposta,
} from '../../api/models';
import { FonteDaAfirmacao, indiceDasFontes } from '../adversario/relatorio-modelo';

/** Regras da escalação provável do adversário na tela (T029), sem Angular. */

/** O gerador perde o "| null" do contrato nos objetos e enumerações anuláveis: devolvemos aqui. */
export type JogadorProvavel = Omit<
  JogadorProvavelResposta,
  'posicao' | 'status' | 'seloDoStatus' | 'cartoes'
> & {
  posicao: NonNullable<JogadorProvavelResposta['posicao']> | null;
  status: NonNullable<JogadorProvavelResposta['status']> | null;
  seloDoStatus: NonNullable<JogadorProvavelResposta['seloDoStatus']> | null;
  cartoes: NonNullable<JogadorProvavelResposta['cartoes']> | null;
};
export type EscalacaoProvavel = Omit<
  EscalacaoProvavelResposta,
  'base' | 'titulares' | 'reservas' | 'ultimoJogo'
> & {
  base: NonNullable<EscalacaoProvavelResposta['base']> | null;
  titulares: JogadorProvavel[];
  reservas: JogadorProvavel[];
  ultimoJogo: NonNullable<EscalacaoProvavelResposta['ultimoJogo']> | null;
};
export type Linha = NonNullable<JogadorProvavel['posicao']>;
export type StatusProvavel = NonNullable<JogadorProvavel['status']>;

export const SIGLA_DA_LINHA: Record<Linha, string> = {
  GOLEIRO: 'GOL',
  DEFESA: 'DEF',
  MEIO: 'MEI',
  ATAQUE: 'ATA',
};

export const ROTULO_DO_STATUS: Record<StatusProvavel, string> = {
  LESIONADO: 'Lesionado',
  SUSPENSO: 'Suspenso',
  PENDURADO: 'Pendurado',
  INCERTO: 'Incerto',
  DISPONIVEL: 'Disponível',
};

export const GRUPO_DO_STATUS: Record<StatusProvavel, 'critico' | 'atencao' | 'bom'> = {
  LESIONADO: 'critico',
  SUSPENSO: 'critico',
  PENDURADO: 'atencao',
  INCERTO: 'atencao',
  DISPONIVEL: 'bom',
};

/** De onde saíram os 11, em uma frase. */
export const EXPLICACAO_DA_BASE: Record<NonNullable<EscalacaoProvavel['base']>, string> = {
  JOGO: 'Escalação deste jogo, publicada pela fonte.',
  FONTES: 'Provável escalação informada pelas fontes, sem quem virou baixa depois.',
  HISTORICO:
    'Nenhuma fonte informou os 11 deste jogo. É a última escalação na formação mais usada, sem quem está fora.',
};

export function sigla(j: Pick<JogadorProvavel, 'posicao'>): string {
  return j.posicao ? SIGLA_DA_LINHA[j.posicao] : '—';
}

/** "2 amarelos", "2 amarelos, pendurado", "Nenhum amarelo" ou "Sem dado". */
export function textoDosCartoes(j: Pick<JogadorProvavel, 'cartoes'>): string {
  const c = j.cartoes;
  if (!c) return 'Sem dado';
  const amarelos =
    c.amarelosAcumulados === 0
      ? 'Nenhum amarelo acumulado'
      : `${c.amarelosAcumulados} ${c.amarelosAcumulados === 1 ? 'amarelo acumulado' : 'amarelos acumulados'}`;
  return c.pendurado ? `${amarelos}, pendurado` : amarelos;
}

/** "Titular em 3 dos últimos 5 jogos com escalação"; vazio sem histórico. */
export function textoDoUso(
  j: Pick<JogadorProvavel, 'jogosComoTitular' | 'jogosComEscalacao'>,
): string {
  if (j.jogosComEscalacao === 0) return '';
  return j.jogosComEscalacao === 1
    ? `${j.jogosComoTitular === 1 ? 'Titular' : 'Não foi titular'} no último jogo com escalação`
    : `Titular em ${j.jogosComoTitular} dos últimos ${j.jogosComEscalacao} jogos com escalação`;
}

/** As fontes (fatos) por trás de um jogador; as partidas de origem já estão na descrição dos fatos. */
export function fontesDe(
  item: Pick<JogadorProvavel | JogadorForaResposta, 'origens'>,
  indice: ReadonlyMap<string, FonteDaAfirmacao>,
): FonteDaAfirmacao[] {
  return item.origens
    .map((o) => indice.get(`${o.tipo}:${o.id}`))
    .filter((f): f is FonteDaAfirmacao => !!f);
}

export function indiceDosFatos(e: EscalacaoProvavel): Map<string, FonteDaAfirmacao> {
  return indiceDasFontes({ fatos: e.fatos, partidas: [], atletas: [] });
}

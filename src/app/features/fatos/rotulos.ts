import type { NomeDoIcone } from '../../compartilhado/icone';
import {
  FatoVerificadoResposta,
  HistoricoDoFatoResposta,
  OrigemDeDadoResposta,
} from '../../api/models';
import { dataEHoraLocal } from '../calendario/datas';

export type Confianca = FatoVerificadoResposta['confianca'];
export type TipoDeFato = FatoVerificadoResposta['tipo'];
export type TipoDeFonte = FatoVerificadoResposta['fonte']['tipo'];
export type SituacaoDoFato = FatoVerificadoResposta['situacao'];
export type EventoDoHistorico = HistoricoDoFatoResposta['evento'];

/** Situação diante das outras fontes sobre o mesmo assunto (T023). */
export const ROTULO_SITUACAO: Record<SituacaoDoFato, string> = {
  VIGENTE: 'Vigente',
  EM_CONFLITO: 'Em conflito',
  CONTESTADO: 'Contestado',
  SUBSTITUIDO: 'Substituído',
};

export const EXPLICACAO_SITUACAO: Record<SituacaoDoFato, string> = {
  VIGENTE: 'Nenhuma fonte ativa diz o contrário',
  EM_CONFLITO: 'Fontes dizem coisas opostas: confira antes de usar',
  CONTESTADO: 'Uma fonte oficial diz o contrário',
  SUBSTITUIDO: 'Uma informação mais recente tomou o lugar desta',
};

/** Conflito pede ação (crítico); contestado e substituído só avisam. */
export const GRUPO_SITUACAO: Record<SituacaoDoFato, 'bom' | 'neutro' | 'atencao' | 'critico'> = {
  VIGENTE: 'bom',
  EM_CONFLITO: 'critico',
  CONTESTADO: 'atencao',
  SUBSTITUIDO: 'neutro',
};

export const ROTULO_EVENTO: Record<EventoDoHistorico, string> = {
  REGISTRADO: 'Registrado',
  ATUALIZADO: 'Valor atualizado',
  REAVALIADO: 'Reavaliado',
  FONTE: 'Mudança na fonte',
};

/** Selos do relatório (docs/03): confirmado oficial, confirmado por várias fontes ou não confirmado. */
export const ROTULO_CONFIANCA: Record<Confianca, string> = {
  OFICIAL: 'Oficial',
  CONFIRMADO_POR_VARIAS: 'Confirmado',
  RUMOR: 'Não confirmado',
};

export const EXPLICACAO_CONFIANCA: Record<Confianca, string> = {
  OFICIAL: 'Veio de uma fonte oficial',
  CONFIRMADO_POR_VARIAS: 'Confirmado por fontes independentes',
  RUMOR: 'Fonte não oficial e ainda sem confirmação',
};

/** Cor fixa de status (o tema do clube não altera): bom, neutro ou atenção. */
export const GRUPO_CONFIANCA: Record<Confianca, 'bom' | 'neutro' | 'atencao'> = {
  OFICIAL: 'bom',
  CONFIRMADO_POR_VARIAS: 'neutro',
  RUMOR: 'atencao',
};

export const ROTULO_TIPO_DE_FATO: Record<TipoDeFato, string> = {
  RESULTADO: 'Resultado',
  CARTAO: 'Cartão',
  PENALTI: 'Pênalti',
  ESCALACAO: 'Escalação usada',
  SUSPENSAO: 'Suspensão',
  LESAO_INFORMADA: 'Lesão informada',
  RETORNO: 'Retorno',
  PROVAVEL_ESCALACAO: 'Provável escalação',
  MUDANCA_TATICA: 'Mudança tática',
};

export const ICONE_TIPO_DE_FATO: Record<TipoDeFato, NomeDoIcone> = {
  RESULTADO: 'trofeu',
  CARTAO: 'cartao',
  PENALTI: 'tatica',
  ESCALACAO: 'elenco',
  SUSPENSAO: 'cartao',
  LESAO_INFORMADA: 'alerta',
  RETORNO: 'confirmar',
  PROVAVEL_ESCALACAO: 'elenco',
  MUDANCA_TATICA: 'tatica',
};

export const ROTULO_TIPO_DE_FONTE: Record<TipoDeFonte, string> = {
  OFICIAL: 'Oficial',
  API_ESPORTIVA: 'API esportiva',
  ESTATISTICA_ABERTA: 'Estatística aberta',
  IMPRENSA: 'Imprensa',
  DEFINIDA_PELO_CLUBE: 'Definida pelo clube',
};

const ORDEM: Record<Confianca, number> = { OFICIAL: 0, CONFIRMADO_POR_VARIAS: 1, RUMOR: 2 };

/**
 * A origem que vale para o selo quando várias fontes trouxeram o mesmo item: a de maior confiança
 * e, no empate, a coleta mais recente.
 */
export function melhorOrigem(
  origens: readonly OrigemDeDadoResposta[],
): Map<string, OrigemDeDadoResposta> {
  const porItem = new Map<string, OrigemDeDadoResposta>();
  for (const o of origens) {
    const atual = porItem.get(o.entidadeId);
    const melhor =
      !atual ||
      ORDEM[o.confianca] < ORDEM[atual.confianca] ||
      (ORDEM[o.confianca] === ORDEM[atual.confianca] && o.coletadoEm > atual.coletadoEm);
    if (melhor) porItem.set(o.entidadeId, o);
  }
  return porItem;
}

/** "08/12 às 14:30", no horário de Brasília. */
export function momento(iso: string): string {
  const { data, hora } = dataEHoraLocal(iso);
  const [, mes, dia] = data.split('-');
  return `${dia}/${mes} às ${hora}`;
}

/** Texto do selo para leitores de tela e dica: "Não confirmado: importado de API X em 08/12 às 14:30". */
export function descricaoDaOrigem(o: OrigemDeDadoResposta): string {
  return `${ROTULO_CONFIANCA[o.confianca]}: importado de ${o.fonte} (${ROTULO_TIPO_DE_FONTE[o.tipoDeFonte].toLowerCase()}) em ${momento(o.coletadoEm)}`;
}

/** Valor estruturado do fato em pares legíveis, na ordem da fonte. */
const ROTULO_CAMPO: Record<string, string> = {
  competicao: 'Competição',
  rodada: 'Rodada',
  dataHora: 'Data',
  situacao: 'Situação',
  mandante: 'Mandante',
  visitante: 'Visitante',
  golsMandante: 'Gols do mandante',
  golsVisitante: 'Gols do visitante',
  atleta: 'Atleta',
  time: 'Time',
  tipo: 'Cartão',
  minuto: 'Minuto',
  partida: 'Partida',
  valor: 'Dado',
  formacao: 'Formação',
  titulares: 'Titulares',
  reservas: 'Banco',
  trecho: 'Trecho da fonte',
  certeza: 'Certeza',
  titulo: 'Matéria',
  publicadoEm: 'Publicado em',
  modelo: 'Modelo de IA',
  versaoPrompt: 'Versão do prompt',
};

/** Campos de apoio da escalação (posição e lugar de cada titular): não se leem como texto. */
const CAMPOS_INTERNOS = new Set(['posicoes', 'grade']);

const ROTULO_VALOR: Record<string, string> = {
  ENCERRADA: 'Encerrada',
  EM_ANDAMENTO: 'Em andamento',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  AMARELO: 'Amarelo',
  VERMELHO: 'Vermelho',
  AFIRMADO: 'Afirmado no texto',
  ESPECULADO: 'Especulado no texto',
};

export function camposDoValor(valor: Record<string, string>): { rotulo: string; valor: string }[] {
  return Object.entries(valor)
    .filter(([chave]) => !CAMPOS_INTERNOS.has(chave))
    .map(([chave, v]) => ({
      rotulo: ROTULO_CAMPO[chave] ?? chave,
      valor: chave === 'dataHora' || chave === 'publicadoEm' ? momento(v) : (ROTULO_VALOR[v] ?? v),
    }));
}

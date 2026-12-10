import { LesaoResposta } from '../../api/models';
import { dataBr, hojeIso } from '../elenco/rotulos';

export type SituacaoLesao = LesaoResposta['situacao'];

export const SITUACOES_LESAO: Record<
  SituacaoLesao,
  { rotulo: string; grupo: 'critico' | 'atencao' | 'bom' }
> = {
  ATIVA: { rotulo: 'Ativa', grupo: 'critico' },
  EM_RETORNO: { rotulo: 'Em retorno', grupo: 'atencao' },
  LIBERADA: { rotulo: 'Liberada', grupo: 'bom' },
};

/** Ações de situação a partir da atual, na ordem em que aparecem (as mesmas transições do back). */
export function acoesDeSituacao(
  atual: SituacaoLesao,
): readonly { para: SituacaoLesao; rotulo: string }[] {
  switch (atual) {
    case 'ATIVA':
      return [
        { para: 'EM_RETORNO', rotulo: 'Iniciar retorno' },
        { para: 'LIBERADA', rotulo: 'Liberar (alta)' },
      ];
    case 'EM_RETORNO':
      return [
        { para: 'ATIVA', rotulo: 'Voltar a ativa' },
        { para: 'LIBERADA', rotulo: 'Liberar (alta)' },
      ];
    case 'LIBERADA':
      return [];
  }
}

/** Dias corridos entre duas datas ISO (aaaa-mm-dd), sem depender de fuso. */
export function diasEntre(de: string, ate: string): number {
  const dia = (iso: string) => {
    const [a, m, d] = iso.split('-').map(Number);
    return Date.UTC(a, m - 1, d) / 86_400_000;
  };
  return Math.round(dia(ate) - dia(de));
}

/** "há 3 dias", "hoje" — tempo desde a lesão. */
export function tempoDesde(iso: string, hoje = hojeIso()): string {
  const dias = diasEntre(iso, hoje);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  return `há ${dias} dias`;
}

/** Previsão como aparece na lista: "18/12 · em 11 dias", "atrasada" ou "sem previsão". */
export function rotuloPrevisao(previsao: string | null, hoje = hojeIso()): string {
  if (!previsao) return 'Sem previsão';
  const dias = diasEntre(hoje, previsao);
  const data = dataBr(previsao).slice(0, 5);
  if (dias < 0) return `${data} · vencida`;
  if (dias === 0) return `${data} · hoje`;
  return `${data} · em ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

import { AcaoNaColetaResposta, SaudeDaFonteResposta } from '../../api/models';

export type StatusDaFonte = SaudeDaFonteResposta['status'];

export const ROTULO_STATUS: Record<StatusDaFonte, string> = {
  ATIVA: 'Ativa',
  COM_FALHA: 'Com falha',
  DESATIVADA: 'Pausada',
};

/** Cores fixas de status (o tema do clube não altera). */
export const GRUPO_STATUS: Record<StatusDaFonte, 'bom' | 'critico' | 'neutro'> = {
  ATIVA: 'bom',
  COM_FALHA: 'critico',
  DESATIVADA: 'neutro',
};

export const ROTULO_ACAO: Record<AcaoNaColetaResposta['tipo'], string> = {
  REEXECUTAR_COLETA: 'Coleta refeita',
  PAUSAR_FONTE: 'Fonte pausada',
  ATIVAR_FONTE: 'Fonte ativada',
  LIGAR_NOME: 'Nome ligado',
  IGNORAR_NOME: 'Nome ignorado',
  RESOLVER_CONFLITO: 'Conflito resolvido',
};

/** "25%", "0%" ou "–" quando não houve coleta na janela. */
export function porcentagem(taxa: number | null): string {
  return taxa === null ? '–' : `${Math.round(taxa * 100)}%`;
}

/** "850 ms", "2,4 s" ou "–". */
export function duracao(ms: number | null): string {
  if (ms === null) return '–';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
}

/** "512 B", "14 KB", "2,1 MB". */
export function volume(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/** "em 25 min", "em 3 h", "em 2 dias" ou "agora". */
export function daquiA(iso: string, agora = new Date()): string {
  const minutos = Math.round((new Date(iso).getTime() - agora.getTime()) / 60000);
  if (minutos <= 0) return 'agora';
  if (minutos < 60) return `em ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 48) return `em ${horas} h`;
  return `em ${Math.round(horas / 24)} dias`;
}

/** "2 h antes do jogo", "30 min antes do jogo" ou, negativo, "3 h depois do início". */
export function antecedencia(minutos: number): string {
  const m = Math.abs(minutos);
  const quanto = m % 60 === 0 ? `${m / 60} h` : `${m} min`;
  return minutos < 0 ? `${quanto} depois do início` : `${quanto} antes do jogo`;
}

/** Singular para 1, plural para o resto (inclusive zero). */
export function plural(n: number, um: string, varios: string): string {
  return n === 1 ? um : varios;
}

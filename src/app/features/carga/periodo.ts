import { FUSO } from '../calendario/datas';

/** Períodos da tela de carga, em dias contando hoje. */
export const PERIODOS = [7, 14, 28] as const;
export type Periodo = (typeof PERIODOS)[number];

/** Hoje no horário de Brasília (aaaa-mm-dd), independente do fuso do navegador. */
export function hojeEmBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
}

/** Soma dias a uma data ISO sem passar pelo fuso local. */
export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d + dias));
  return data.toISOString().slice(0, 10);
}

/** Período de {@link dias} dias terminando em hoje (inclusive). */
export function periodo(dias: number, hoje = hojeEmBrasilia()): { de: string; ate: string } {
  return { de: somarDias(hoje, -(dias - 1)), ate: hoje };
}

/** Todas as datas de {@link de} a {@link ate}, inclusive. */
export function diasDoPeriodo(de: string, ate: string): string[] {
  const dias: string[] = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    dias.push(d);
  }
  return dias;
}

/** "07/12" a partir de aaaa-mm-dd. */
export function diaEMes(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function numero(valor: number): string {
  return NUMERO.format(valor);
}

/** "hoje", "ontem", "há 3 dias". */
export function haQuantosDias(dias: number | null | undefined): string {
  if (dias === null || dias === undefined) return '–';
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'ontem';
  return `há ${dias} dias`;
}

/** Cabeçalho e uma linha de exemplo, no padrão do Excel em português (separador ";"). */
export function modeloDePlanilha(exemploAtleta: string, hoje = hojeEmBrasilia()): string {
  const [a, m, d] = hoje.split('-');
  return `atleta;data;sessao;minutos;carga;pse\r\n${exemploAtleta};${d}/${m}/${a};1;75;450;6\r\n`;
}

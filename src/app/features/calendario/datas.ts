/**
 * Datas do calendário. A API trafega instantes em UTC; a tela mostra e recebe tudo no fuso do
 * futebol brasileiro (America/Sao_Paulo), qualquer que seja o fuso do navegador.
 */
export const FUSO = 'America/Sao_Paulo';

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function campos(instante: Date): Record<string, string> {
  return Object.fromEntries(partes.formatToParts(instante).map((p) => [p.type, p.value]));
}

/** Data (aaaa-mm-dd) e hora (hh:mm) do instante no fuso do calendário. */
export function dataEHoraLocal(iso: string): { data: string; hora: string } {
  const c = campos(new Date(iso));
  return { data: `${c['year']}-${c['month']}-${c['day']}`, hora: `${c['hour']}:${c['minute']}` };
}

/** Diferença do fuso para UTC no instante, como "-03:00". */
function deslocamento(instante: Date): string {
  const c = campos(instante);
  const comoUtc = Date.UTC(+c['year'], +c['month'] - 1, +c['day'], +c['hour'], +c['minute']);
  const minutos = Math.round((comoUtc - instante.getTime()) / 60000);
  const sinal = minutos < 0 ? '-' : '+';
  const abs = Math.abs(minutos);
  return `${sinal}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** Data e hora digitadas (fuso do calendário) no formato ISO com deslocamento, para a API. */
export function paraIsoComFuso(data: string, hora: string): string {
  const aproximado = new Date(`${data}T${hora}:00Z`);
  const ajuste = deslocamento(aproximado);
  // Confere de novo no instante corrigido (mudança de horário de verão no meio do caminho).
  const corrigido = new Date(`${data}T${hora}:00${ajuste}`);
  return `${data}T${hora}:00${deslocamento(corrigido)}`;
}

const DIA_SEMANA = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'short' });
const MES = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, month: 'short' });
const MES_LONGO = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, month: 'long' });
const ANO = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, year: 'numeric' });

const semPonto = (texto: string) => texto.replace('.', '');

/** Partes para o bloco de data da lista: dia "18", mês "abr", semana "sáb", hora "16:00". */
export function blocoDeData(iso: string): {
  dia: string;
  mes: string;
  semana: string;
  hora: string;
} {
  const instante = new Date(iso);
  const { data, hora } = dataEHoraLocal(iso);
  return {
    dia: data.slice(8, 10),
    mes: semPonto(MES.format(instante)),
    semana: semPonto(DIA_SEMANA.format(instante)),
    hora,
  };
}

/** "sáb, 18 de abril · 16:00" (com o ano se for diferente do ano de referência). */
export function dataPorExtenso(iso: string, referencia = new Date()): string {
  const instante = new Date(iso);
  const { data, hora } = dataEHoraLocal(iso);
  const ano = ANO.format(instante);
  const comAno = ano !== ANO.format(referencia) ? ` de ${ano}` : '';
  const semana = semPonto(DIA_SEMANA.format(instante));
  return `${semana}, ${+data.slice(8, 10)} de ${MES_LONGO.format(instante)}${comAno} · ${hora}`;
}

/** "hoje", "amanhã", "em 3 dias", "há 2 dias", contando dias do calendário no fuso. */
export function distanciaEmDias(iso: string, agora = new Date()): string {
  const dia = (d: Date) => {
    const c = campos(d);
    return Date.UTC(+c['year'], +c['month'] - 1, +c['day']) / 86_400_000;
  };
  const dias = dia(new Date(iso)) - dia(agora);
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  if (dias === -1) return 'ontem';
  return dias > 0 ? `em ${dias} dias` : `há ${-dias} dias`;
}

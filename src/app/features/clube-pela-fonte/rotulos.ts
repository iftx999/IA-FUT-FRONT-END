const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "abr a dez de 2024"; "" sem datas. Datas no formato AAAA-MM-DD, sem fuso. */
export function periodo(inicio: string | null, fim: string | null): string {
  if (!inicio || !fim) return '';
  const [ai, mi] = inicio.split('-').map(Number);
  const [af, mf] = fim.split('-').map(Number);
  if (ai === af) return `${MESES[mi - 1]} a ${MESES[mf - 1]} de ${af}`;
  return `${MESES[mi - 1]} de ${ai} a ${MESES[mf - 1]} de ${af}`;
}

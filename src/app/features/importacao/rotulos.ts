import { ImportacaoDeColetaResposta, NomeEmRevisaoResposta } from '../../api/models';

export const ROTULO_TIPO: Record<NomeEmRevisaoResposta['tipo'], string> = {
  COMPETICAO: 'Competição',
  TIME: 'Time',
  ATLETA: 'Atleta',
};

export const ROTULO_SITUACAO: Record<ImportacaoDeColetaResposta['situacao'], string> = {
  COMPLETA: 'Completa',
  COM_PENDENCIAS: 'Com pendências',
  INVALIDA: 'Inválida',
};

/** "2 partidas e 1 cartão importados; 1 partida aguarda revisão". */
export function resumo(i: ImportacaoDeColetaResposta): string {
  if (i.situacao === 'INVALIDA') return i.erro ?? 'Conteúdo fora do formato esperado';
  const feito = [
    contar(i.partidasImportadas, 'partida', 'partidas'),
    contar(i.cartoesImportados, 'cartão', 'cartões'),
  ].join(' e ');
  const partes = [`${feito} importados`];
  const espera = i.partidasPendentes + i.cartoesPendentes;
  if (espera > 0) partes.push(`${contar(espera, 'item aguarda', 'itens aguardam')} revisão`);
  if (i.cartoesRecusados > 0) {
    partes.push(contar(i.cartoesRecusados, 'cartão recusado', 'cartões recusados'));
  }
  return partes.join('; ');
}

function contar(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

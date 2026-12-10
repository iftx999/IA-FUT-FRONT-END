import { comparacao, fontes, relatorio } from './dados-de-teste-relatorio';
import {
  fontesDaAfirmacao,
  indiceDasFontes,
  itensPorId,
  mudancaDaAfirmacao,
  mudancasPorSecao,
  numerarFontes,
  semDadoNovo,
} from './relatorio-modelo';

describe('relatorio-modelo', () => {
  const r = relatorio();
  const itens = itensPorId(r);
  const indice = indiceDasFontes(fontes());
  const afirmacao = (codigo: string) => r.secoes.find((s) => s.codigo === codigo)!.afirmacoes[0];

  it('fontes de uma afirmação: fatos primeiro, sem repetir, com link só quando há URL', () => {
    const lista = fontesDaAfirmacao(afirmacao('COMO_JOGA'), itens, indice);

    expect(lista.map((f) => f.tipo)).toEqual(['FATO', 'PARTIDA']);
    expect(lista[0].detalhe).toContain('Jornal A');
    expect(lista[0].url).toBe('https://jornal.teste/materia/1');
    expect(lista[1].titulo).toBe('Flamengo 2 × 1 Vasco');
    expect(lista[1].url).toBeNull();
    expect(fontesDaAfirmacao(afirmacao('ESCALACAO'), itens, indice)[0].url).toBeNull();
  });

  it('numera as fontes na ordem do relatório, cada uma uma vez', () => {
    const { lista, numero } = numerarFontes(r, indice);

    expect(lista.map((f) => f.chave)).toEqual(['FATO:f1', 'FATO:f2', 'PARTIDA:p0']);
    expect(numero.get('FATO:f1')).toBe(1);
    expect(numero.get('PARTIDA:p0')).toBe(3);
  });

  it('comparação: marca a afirmação cujo item mudou; a que não mudou fica sem marca', () => {
    const m = comparacao().mudancas;

    expect(mudancaDaAfirmacao(afirmacao('ESCALACAO'), itens, m)).toBe('MUDOU');
    expect(mudancaDaAfirmacao(afirmacao('LESOES'), itens, m)).toBeNull();
    expect(semDadoNovo('Pendurados do adversário: sem dado.', m)).toBe(true);
    expect(semDadoNovo('Pendurados do adversário: sem dado.', [])).toBe(false);
  });

  it('comparação: o selo mudou sozinho só marca "selo"; conteúdo pesa mais', () => {
    const selo = { ...comparacao().mudancas[1], tipo: 'SELO' as const };
    expect(mudancaDaAfirmacao(afirmacao('ESCALACAO'), itens, [selo])).toBe('SELO');
  });

  it('agrupa as mudanças na ordem das seções, inclusive o que saiu', () => {
    const grupos = mudancasPorSecao(r, comparacao().mudancas);

    expect(grupos.map((g) => g.codigo)).toEqual(['CARTOES', 'LESOES', 'ESCALACAO']);
    expect(grupos[1].mudancas[0].tipo).toBe('SAIU');
  });
});

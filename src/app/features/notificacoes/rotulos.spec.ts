import { agruparPorDia, destino, quando } from './rotulos';
import { notificacao } from './dados-de-teste';

describe('rótulos das notificações', () => {
  const agora = new Date('2026-12-07T15:00:00Z');

  it('descreve há quanto tempo chegou', () => {
    expect(quando('2026-12-07T14:59:40Z', agora)).toBe('agora');
    expect(quando('2026-12-07T14:55:00Z', agora)).toBe('há 5 min');
    expect(quando('2026-12-07T12:00:00Z', agora)).toBe('há 3 h');
    expect(quando('2026-12-06T12:00:00Z', agora)).toBe('ontem');
    expect(quando('2026-12-03T12:00:00Z', agora)).toBe('há 4 dias');
    expect(quando('2026-11-20T12:00:00Z', agora)).toBe('20/11');
  });

  it('agrupa por dia no fuso de Brasília, mantendo a ordem', () => {
    const grupos = agruparPorDia(
      [
        notificacao({ id: 'a', criadaEm: '2026-12-07T14:00:00Z' }),
        notificacao({ id: 'b', criadaEm: '2026-12-07T02:30:00Z' }), // 06/12 23h30 em Brasília
        notificacao({ id: 'c', criadaEm: '2026-12-01T12:00:00Z' }),
      ],
      agora,
    );
    expect(grupos.map((g) => g.titulo)).toEqual(['Hoje', 'Ontem', '01/12/2026']);
    expect(grupos[1].itens.map((n) => n.id)).toEqual(['b']);
  });

  it('leva à ficha do atleta', () => {
    expect(destino(notificacao())).toBe('/elenco/a1');
    expect(destino(notificacao({ atletaId: null }))).toBe('/notificacoes');
  });

  it('leva a fadiga à carga do atleta para quem vê a carga', () => {
    const fadiga = notificacao({ tipo: 'FADIGA', titulo: 'João Pedro está com fadiga alta' });
    expect(destino(fadiga, 'PREPARACAO_FISICA')).toBe('/carga/atletas/a1');
    expect(destino(fadiga, 'COMISSAO_TECNICA')).toBe('/carga/atletas/a1');
    expect(destino(fadiga, 'MEDICO')).toBe('/elenco/a1');
    expect(destino(notificacao({ tipo: 'FALHA_DE_COLETA', atletaId: null }), 'ANALISTA')).toBe(
      '/notificacoes',
    );
  });

  it('segue o link do alerta, só se for caminho do app', () => {
    const pronto = notificacao({
      tipo: 'RELATORIO_PRONTO',
      atletaId: null,
      link: '/calendario/partidas/p1/relatorio?versao=r1',
    });
    expect(destino(pronto, 'COMISSAO_TECNICA')).toBe('/calendario/partidas/p1/relatorio?versao=r1');
    expect(destino(notificacao({ atletaId: null, link: 'https://fora.dev/x' }))).toBe(
      '/notificacoes',
    );
    expect(destino(notificacao({ atletaId: null, link: '//fora.dev/x' }))).toBe('/notificacoes');
  });
});

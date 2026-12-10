import { OrigemDeDadoResposta } from '../../api/models';
import { camposDoValor, descricaoDaOrigem, melhorOrigem, momento } from './rotulos';

function origem(extra: Partial<OrigemDeDadoResposta> = {}): OrigemDeDadoResposta {
  return {
    entidadeId: 'p1',
    tipo: 'RESULTADO',
    confianca: 'RUMOR',
    fonte: 'API de teste',
    tipoDeFonte: 'API_ESPORTIVA',
    coletadoEm: '2026-12-08T17:30:00Z',
    ...extra,
  };
}

describe('rótulos dos fatos', () => {
  it('escolhe a origem de maior confiança e, no empate, a mais recente', () => {
    const m = melhorOrigem([
      origem({ fonte: 'Jornal' }),
      origem({ fonte: 'Federação', confianca: 'OFICIAL' }),
      origem({ entidadeId: 'c1', fonte: 'Velha', coletadoEm: '2026-12-01T10:00:00Z' }),
      origem({ entidadeId: 'c1', fonte: 'Nova', coletadoEm: '2026-12-07T10:00:00Z' }),
    ]);
    expect(m.get('p1')?.fonte).toBe('Federação');
    expect(m.get('c1')?.fonte).toBe('Nova');
  });

  it('descreve a origem no horário de Brasília, sem URL', () => {
    expect(momento('2026-12-08T17:30:00Z')).toBe('08/12 às 14:30');
    expect(descricaoDaOrigem(origem())).toBe(
      'Não confirmado: importado de API de teste (api esportiva) em 08/12 às 14:30',
    );
  });

  it('traduz os campos do valor e mantém a ordem da fonte', () => {
    expect(camposDoValor({ atleta: 'João', tipo: 'AMARELO', minuto: '33', extra: 'x' })).toEqual([
      { rotulo: 'Atleta', valor: 'João' },
      { rotulo: 'Cartão', valor: 'Amarelo' },
      { rotulo: 'Minuto', valor: '33' },
      { rotulo: 'extra', valor: 'x' },
    ]);
  });

  it('traduz os campos de fato extraído de texto', () => {
    expect(
      camposDoValor({
        trecho: 'Diego deixou o treino',
        certeza: 'ESPECULADO',
        publicadoEm: '2026-12-08T17:30:00Z',
      }),
    ).toEqual([
      { rotulo: 'Trecho da fonte', valor: 'Diego deixou o treino' },
      { rotulo: 'Certeza', valor: 'Especulado no texto' },
      { rotulo: 'Publicado em', valor: '08/12 às 14:30' },
    ]);
  });
});

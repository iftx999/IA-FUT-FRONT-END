import { NAO_CALCULADA } from '../fadiga/rotulos';
import {
  SituacaoDoEscalado,
  VAZIA,
  avisoDe,
  comparar,
  completa,
  efeitoDaSimulacao,
  mover,
} from './escalacao';

describe('regras da escalação em edição', () => {
  it('coloca do elenco na vaga e devolve ao elenco quem estava nela', () => {
    let e = mover(VAZIA, 'a', { tipo: 'vaga', vaga: 0 });
    e = mover(e, 'b', { tipo: 'vaga', vaga: 0 });
    expect(e.titulares[0]).toBe('b');
    expect(e.titulares).not.toContain('a');
    expect(e.reservas).toEqual([]);
  });

  it('troca dois titulares de vaga', () => {
    let e = mover(VAZIA, 'a', { tipo: 'vaga', vaga: 0 });
    e = mover(e, 'b', { tipo: 'vaga', vaga: 5 });
    e = mover(e, 'a', { tipo: 'vaga', vaga: 5 });
    expect(e.titulares[0]).toBe('b');
    expect(e.titulares[5]).toBe('a');
  });

  it('reserva que entra na vaga ocupada troca com o titular no banco', () => {
    let e = mover(VAZIA, 'a', { tipo: 'vaga', vaga: 3 });
    e = mover(e, 'r1', { tipo: 'reservas' });
    e = mover(e, 'r2', { tipo: 'reservas' });
    e = mover(e, 'r2', { tipo: 'vaga', vaga: 3 });
    expect(e.titulares[3]).toBe('r2');
    expect(e.reservas).toEqual(['r1', 'a']);
    e = mover(e, 'r1', { tipo: 'vaga', vaga: 4 });
    expect(e.reservas).toEqual(['a']);
  });

  it('ordena o banco e remove da escalação', () => {
    let e = mover(VAZIA, 'a', { tipo: 'reservas' });
    e = mover(e, 'b', { tipo: 'reservas' });
    e = mover(e, 'b', { tipo: 'reservas', indice: 0 });
    expect(e.reservas).toEqual(['b', 'a']);
    e = mover(e, 'x', { tipo: 'vaga', vaga: 1 });
    e = mover(e, 'x', { tipo: 'reservas', indice: 1 });
    expect(e.titulares[1]).toBeNull();
    expect(e.reservas).toEqual(['b', 'x', 'a']);
    e = mover(e, 'b', { tipo: 'elenco' });
    expect(e.reservas).toEqual(['x', 'a']);
  });

  it('só está completa com 11 titulares', () => {
    let e = VAZIA;
    for (let i = 0; i < 10; i++) e = mover(e, `t${i}`, { tipo: 'vaga', vaga: i });
    expect(completa(e)).toBe(false);
    e = mover(e, 't10', { tipo: 'vaga', vaga: 10 });
    expect(completa(e)).toBe(true);
  });

  it('avisa suspenso e lesionado como crítico e pendurado como atenção', () => {
    expect(avisoDe('Caio', 'SUSPENSO')?.gravidade).toBe('critico');
    expect(avisoDe('Caio', 'LESIONADO')?.gravidade).toBe('critico');
    expect(avisoDe('Caio', 'PENDURADO')).toEqual({
      gravidade: 'atencao',
      texto: 'Caio está pendurado: mais um amarelo e cumpre suspensão.',
    });
    expect(avisoDe('Caio', 'APTO')).toBeNull();
    const alta = {
      nivel: 'ALTA' as const,
      motivos: ['3 jogos em 7 dias (limite: 3)'],
      pendencias: [],
    };
    expect(avisoDe('Caio', 'APTO', alta)).toEqual({
      gravidade: 'atencao',
      texto: 'Caio está com fadiga alta: 3 jogos em 7 dias (limite: 3).',
    });
    expect(avisoDe('Caio', 'SUSPENSO', alta)?.gravidade).toBe('critico');
    expect(avisoDe('Caio', 'SUSPENSO', alta)?.texto).toContain('Também está com fadiga alta');
    expect(avisoDe('Caio', 'APTO', { ...alta, nivel: 'MEDIA' })).toBeNull();
  });

  it('compara titulares com a escalação anterior', () => {
    expect(comparar(['a', 'b', null], ['b', 'c'])).toEqual({ entraram: ['a'], sairam: ['c'] });
  });

  it('mover um atleta mantém as posições livres e as setas do desenho', () => {
    const setas = [{ atletaId: 'a', funcao: 'APOIO' as const, x: 10, y: 10 }];
    const base = { ...VAZIA, posicoes: { 3: { x: 10, y: 20 } }, setas };
    for (const destino of [
      { tipo: 'vaga', vaga: 3 },
      { tipo: 'reservas' },
      { tipo: 'elenco' },
    ] as const) {
      const e = mover(base, 'a', destino);
      expect(e.posicoes).toEqual(base.posicoes);
      expect(e.setas).toEqual(setas);
    }
  });

  it('"e se": conta antes e depois, mostra os avisos novos e quem deixa de ter aviso', () => {
    const a = (id: string, status: SituacaoDoEscalado['status']): SituacaoDoEscalado => ({
      id,
      nome: id.toUpperCase(),
      status,
      fadiga: NAO_CALCULADA,
    });
    const cansado = {
      ...a('f', 'APTO'),
      fadiga: { nivel: 'ALTA' as const, motivos: ['3 jogos em 7 dias'], pendencias: [] },
    };
    const antes = [a('l', 'LESIONADO'), a('p', 'PENDURADO'), a('ok', 'APTO')];
    const depois = [a('p', 'PENDURADO'), cansado, a('q', 'PENDURADO')];
    const efeito = efeitoDaSimulacao(antes, depois);
    expect(efeito.contagem).toEqual([
      { rotulo: 'Indisponíveis', antes: 1, depois: 0 },
      { rotulo: 'Pendurados', antes: 1, depois: 2 },
      { rotulo: 'Em retorno', antes: 0, depois: 0 },
      { rotulo: 'Fadiga alta', antes: 0, depois: 1 },
    ]);
    expect(efeito.novos.map((x) => x.texto)).toEqual([
      'F está com fadiga alta: 3 jogos em 7 dias.',
      'Q está pendurado: mais um amarelo e cumpre suspensão.',
    ]);
    expect(efeito.resolvidos).toEqual(['L']);
    expect(efeitoDaSimulacao(antes, antes)).toMatchObject({ novos: [], resolvidos: [] });
  });
});

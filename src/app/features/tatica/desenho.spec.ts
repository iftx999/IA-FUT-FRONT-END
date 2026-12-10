import { VagaResposta } from '../../api/models';
import {
  acompanhar,
  compararTimes,
  destinoPadrao,
  limitar,
  lugares,
  pontoNoCampo,
  tracoDaSeta,
} from './desenho';

const CAMPO = { left: 100, top: 50, width: 340, height: 500 };
const vaga = (rotulo: string, x: number, y: number): VagaResposta => ({ rotulo, x, y });
const seta = (atletaId: string, x: number, y: number) => ({
  atletaId,
  funcao: 'APOIO' as const,
  x,
  y,
});

describe('desenho no campo', () => {
  it('converte o ponteiro em porcentagem, com o ataque para cima', () => {
    expect(pontoNoCampo({ clientX: 270, clientY: 300 }, CAMPO)).toEqual({ x: 50, y: 50 });
    expect(pontoNoCampo({ clientX: 185, clientY: 150 }, CAMPO)).toEqual({ x: 25, y: 80 });
  });

  it('dá o mesmo ponto em qualquer tamanho de tela', () => {
    const grande = { left: 0, top: 0, width: 680, height: 1000 };
    const pequeno = { left: 13, top: 7, width: 272, height: 400 };
    for (const [px, py] of [
      [0.2, 0.3],
      [0.77, 0.91],
      [0.5, 0.08],
    ]) {
      expect(pontoNoCampo({ clientX: px * 680, clientY: py * 1000 }, grande)).toEqual(
        pontoNoCampo({ clientX: 13 + px * 272, clientY: 7 + py * 400 }, pequeno),
      );
    }
  });

  it('não deixa sair do campo e arredonda para duas casas', () => {
    expect(pontoNoCampo({ clientX: 0, clientY: 9999 }, CAMPO)).toEqual({ x: 4, y: 4 });
    expect(limitar({ x: 120, y: 33.33333 })).toEqual({ x: 96, y: 33.33 });
  });

  it('aplica a posição livre só na vaga dela', () => {
    const vagas = [vaga('GOL', 50, 6), vaga('LD', 85, 26)];
    expect(lugares(vagas, { 1: { x: 70, y: 60 } })).toEqual([vagas[0], vaga('LD', 70, 60)]);
  });

  it('a seta vai junto com o atleta e some quando ele sai do time', () => {
    const antes = new Map([
      ['a', { x: 20, y: 20 }],
      ['b', { x: 50, y: 50 }],
    ]);
    const depois = new Map([
      ['a', { x: 30, y: 25 }],
      ['c', { x: 50, y: 50 }],
    ]);
    expect(acompanhar([seta('a', 20, 40), seta('b', 50, 70)], antes, depois)).toEqual([
      seta('a', 30, 45),
    ]);
  });

  it('seta padrão vai para a frente, ou para trás perto do gol adversário', () => {
    expect(destinoPadrao({ x: 50, y: 40 })).toEqual({ x: 50, y: 58 });
    expect(destinoPadrao({ x: 50, y: 90 })).toEqual({ x: 50, y: 72 });
  });

  it('a marcação termina em barra e as outras em flecha; seta curta demais não é desenhada', () => {
    const de = { x: 50, y: 20 };
    const apoio = tracoDaSeta(de, { x: 50, y: 60 }, 'APOIO')!;
    const marcacao = tracoDaSeta(de, { x: 50, y: 60 }, 'MARCACAO')!;
    expect(apoio.linha).toBe('M34 75L34 42');
    expect(apoio.ponta).toMatch(/Z$/);
    expect(marcacao.linha).toBe('M34 75L34 40');
    expect(marcacao.ponta).not.toMatch(/Z$/);
    expect(apoio.tracejado).not.toBe(marcacao.tracejado);
    expect(tracoDaSeta(de, { x: 51, y: 22 }, 'APOIO')).toBeNull();
  });

  it('compara dois times: atletas diferentes, troca de função e mudança de lugar', () => {
    const vagas = [vaga('GOL', 50, 6), vaga('LD', 85, 26), vaga('VOL', 50, 40), vaga('CA', 50, 88)];
    const a = { titulares: ['g', 'x', 'v', 'c'], vagas };
    const b = {
      titulares: ['g', 'v', 'y', 'c'],
      vagas: lugares(vagas, { 0: { x: 51, y: 7 }, 3: { x: 40, y: 80 } }),
    };
    expect(compararTimes(a, b)).toEqual({
      soNaPrimeira: ['x'],
      soNaSegunda: ['y'],
      mudaram: [
        { atletaId: 'v', descricao: 'VOL → LD' },
        { atletaId: 'c', descricao: 'CA, mais atrás e mais à esquerda' },
      ],
    });
  });
});

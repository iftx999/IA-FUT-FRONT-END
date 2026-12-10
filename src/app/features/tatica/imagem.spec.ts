import { NAO_CALCULADA } from '../fadiga/rotulos';
import { desenharEscalacao } from './imagem';
import { JogadorEmCampo } from './jogador';

/** O jsdom não tem canvas: guarda o que foi desenhado. */
function contexto() {
  const textos: string[] = [];
  const caminhos: string[] = [];
  const alvo: Record<string, unknown> = {
    fillText: (t: string) => textos.push(t),
    stroke: (p?: { d: string }) => p && caminhos.push(p.d),
    measureText: (t: string) => ({ width: t.length * 10 }),
  };
  const ctx = new Proxy(alvo, {
    get: (o, k: string) => o[k] ?? (() => undefined),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, textos, caminhos };
}

describe('imagem da escalação', () => {
  beforeEach(() =>
    vi.stubGlobal(
      'Path2D',
      class {
        constructor(readonly d: string) {}
      },
    ),
  );
  afterEach(() => vi.unstubAllGlobals());

  it('leva nomes, posições e setas, e nada de status ou fadiga', () => {
    const jogador: JogadorEmCampo = {
      id: 'a',
      nome: 'Caio Lima',
      posicao: 'VOLANTE',
      status: 'LESIONADO',
      amarelos: 2,
      fadiga: { ...NAO_CALCULADA, nivel: 'ALTA', motivos: ['3 jogos'] },
    };
    const { ctx, textos, caminhos } = contexto();
    desenharEscalacao(ctx, {
      titulo: 'Time A × Time B',
      detalhe: 'Série A',
      vagas: [
        { rotulo: 'VOL', x: 50, y: 20 },
        { rotulo: 'CA', x: 50, y: 88 },
      ],
      jogadores: [jogador, null],
      setas: [{ atletaId: 'a', funcao: 'MARCACAO', x: 50, y: 60 }],
    });
    expect(textos).toEqual(['Time A × Time B', 'Série A', 'VOL', 'Caio Lima', 'CA', 'Marcação']);
    expect(caminhos).toContain('M34 75L34 40');
  });
});

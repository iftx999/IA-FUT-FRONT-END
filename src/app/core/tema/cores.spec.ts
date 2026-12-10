import {
  BRANCO,
  CONTRASTE_AA,
  SUPERFICIE_CLARA,
  SUPERFICIE_ESCURA,
  TINTA,
  ajustarContraste,
  calcularTema,
  contraste,
  escala,
  textoSobre,
  variaveisDoTema,
} from './cores';

describe('cores do tema', () => {
  it('calcula o contraste WCAG conhecido', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contraste('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contraste('#767676', '#FFFFFF')).toBeCloseTo(4.54, 1);
  });

  it('gera a escala do claro ao escuro com a própria cor no 500', () => {
    const e = escala('#1b5e20');
    expect(e[500]).toBe('#1B5E20');
    const tons = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
    const luz = tons.map((t) => contraste(e[t], '#000000'));
    for (let i = 1; i < luz.length; i++) expect(luz[i]).toBeLessThan(luz[i - 1]);
  });

  it('escolhe o texto com mais contraste', () => {
    expect(textoSobre('#0D47A1')).toBe(BRANCO);
    expect(textoSobre('#FFEB3B')).toBe(TINTA);
    expect(textoSobre('#FFFFFF')).toBe(TINTA);
    expect(textoSobre('#000000')).toBe(BRANCO);
  });

  it.each([
    ['amarelo claro', '#FFEB3B'],
    ['branco', '#FFFFFF'],
    ['preto', '#000000'],
    ['verde-limão', '#C6FF00'],
    ['vermelho', '#D32F2F'],
  ])('%s: destaque, texto e menu sempre com contraste AA', (_nome, cor) => {
    const t = calcularTema(cor);
    expect(contraste(t.destaque.claro, SUPERFICIE_CLARA)).toBeGreaterThanOrEqual(CONTRASTE_AA);
    expect(contraste(t.destaque.escuro, SUPERFICIE_ESCURA)).toBeGreaterThanOrEqual(CONTRASTE_AA);
    expect(contraste(t.destaque.claro, t.textoSobreDestaque.claro)).toBeGreaterThanOrEqual(
      CONTRASTE_AA,
    );
    expect(contraste(t.destaque.escuro, t.textoSobreDestaque.escuro)).toBeGreaterThanOrEqual(
      CONTRASTE_AA,
    );
    expect(contraste(t.menu, BRANCO)).toBeGreaterThanOrEqual(CONTRASTE_AA);
    expect(contraste(t.acentoNoMenu, t.menu)).toBeGreaterThanOrEqual(CONTRASTE_AA);
  });

  it('avisa quando ajusta uma cor ilegível e não avisa quando ela já serve', () => {
    expect(calcularTema('#FFEB3B').avisos.map((a) => a.cor)).toEqual(['primaria']);
    expect(calcularTema('#FFFFFF').avisos).toHaveLength(1);
    expect(calcularTema('#1B5E20').avisos).toEqual([]);
    expect(calcularTema('#1B5E20', '#1B5E20').avisos.map((a) => a.cor)).toEqual(['secundaria']);
  });

  it('ajusta para longe do fundo', () => {
    const ajustada = ajustarContraste('#FFEB3B', '#FFFFFF');
    expect(contraste(ajustada, '#FFFFFF')).toBeGreaterThanOrEqual(CONTRASTE_AA);
    expect(ajustarContraste('#1B5E20', '#FFFFFF')).toBe('#1B5E20');
  });

  it('nunca escreve variáveis de status', () => {
    const nomes = Object.keys(variaveisDoTema(calcularTema('#D32F2F', '#FFD600')));
    expect(nomes.some((n) => n.startsWith('--status-') || n.startsWith('--cartao-'))).toBe(false);
    expect(nomes).toContain('--clube-primaria');
    expect(nomes).toContain('--clube-secundaria');
    expect(nomes).toContain('--clube-primaria-50');
    expect(nomes).toContain('--mat-sys-primary');
  });
});

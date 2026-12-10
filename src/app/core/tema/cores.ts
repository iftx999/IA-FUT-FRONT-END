/**
 * Cálculo das cores do tema do clube: escala de tons, cor do texto e contraste WCAG. Funções puras,
 * sem DOM, usadas pelo tema aplicado e pela pré-visualização na tela do clube.
 */

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Contraste mínimo WCAG AA para texto normal. */
export const CONTRASTE_AA = 4.5;

export const BRANCO = '#FFFFFF';
/** Tinta escura do app (texto sobre cores claras). */
export const TINTA = '#10201B';
/** Superfícies onde a cor de destaque aparece como texto, link e ícone. */
export const SUPERFICIE_CLARA = '#FFFFFF';
export const SUPERFICIE_ESCURA = '#17211D';

export function paraRgb(hex: string): Rgb {
  const limpo = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(limpo)) {
    throw new Error(`cor inválida: ${hex}`);
  }
  return {
    r: parseInt(limpo.slice(0, 2), 16),
    g: parseInt(limpo.slice(2, 4), 16),
    b: parseInt(limpo.slice(4, 6), 16),
  };
}

export function paraHex({ r, g, b }: Rgb): string {
  const canal = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, '0');
  return `#${canal(r)}${canal(g)}${canal(b)}`.toUpperCase();
}

export function ehCorValida(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

/** Luminância relativa (WCAG 2.x). */
export function luminancia(hex: string): number {
  const { r, g, b } = paraRgb(hex);
  const linear = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Razão de contraste entre duas cores, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/** Mistura em sRGB: {@code peso} 0 devolve {@code a}, 1 devolve {@code b}. */
export function misturar(a: string, b: string, peso: number): string {
  const x = paraRgb(a);
  const y = paraRgb(b);
  return paraHex({
    r: x.r + (y.r - x.r) * peso,
    g: x.g + (y.g - x.g) * peso,
    b: x.b + (y.b - x.b) * peso,
  });
}

/** Texto (branco ou tinta escura) com mais contraste sobre a cor. */
export function textoSobre(fundo: string): string {
  return contraste(fundo, BRANCO) >= contraste(fundo, TINTA) ? BRANCO : TINTA;
}

export type Tom = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;

/** Escala de tons: 500 é a própria cor; abaixo clareia (mistura com branco), acima escurece. */
export function escala(hex: string): Record<Tom, string> {
  const base = paraHex(paraRgb(hex));
  return {
    50: misturar(base, BRANCO, 0.92),
    100: misturar(base, BRANCO, 0.84),
    200: misturar(base, BRANCO, 0.66),
    300: misturar(base, BRANCO, 0.46),
    400: misturar(base, BRANCO, 0.24),
    500: base,
    600: misturar(base, '#000000', 0.16),
    700: misturar(base, '#000000', 0.32),
    800: misturar(base, '#000000', 0.48),
    900: misturar(base, '#000000', 0.64),
  };
}

/**
 * Aproxima a cor de {@code alvo} (preto ou branco) aos poucos até o contraste com {@code fundo}
 * chegar a {@code minimo}. Devolve a própria cor se já bastar.
 */
export function ajustarContraste(
  cor: string,
  fundo: string,
  minimo = CONTRASTE_AA,
  alvo: string = luminancia(fundo) > 0.5 ? '#000000' : BRANCO,
): string {
  const base = paraHex(paraRgb(cor));
  if (contraste(base, fundo) >= minimo) return base;
  for (let passo = 1; passo <= 100; passo++) {
    const tentativa = misturar(base, alvo, passo / 100);
    if (contraste(tentativa, fundo) >= minimo) return tentativa;
  }
  return alvo;
}

/** Diferença perceptível entre duas cores (distância simples em RGB, 0 a ~441). */
function distancia(a: string, b: string): number {
  const x = paraRgb(a);
  const y = paraRgb(b);
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
}

export interface Aviso {
  readonly cor: 'primaria' | 'secundaria';
  readonly mensagem: string;
}

/** Tema calculado a partir das cores do clube, para o modo claro e o escuro. */
export interface TemaCalculado {
  readonly primaria: string;
  readonly secundaria: string;
  readonly escala: Record<Tom, string>;
  /** Destaque (botões, links, abas) já com contraste AA sobre a superfície de cada modo. */
  readonly destaque: { readonly claro: string; readonly escuro: string };
  readonly textoSobreDestaque: { readonly claro: string; readonly escuro: string };
  /** Fundo do menu lateral e da barra (sempre escuro, derivado da primária). */
  readonly menu: string;
  readonly menuClaro: string;
  /** Acento sobre o menu (item ativo, escudo do clube nos confrontos), a partir da secundária. */
  readonly acentoNoMenu: string;
  readonly textoSobreAcento: string;
  readonly avisos: readonly Aviso[];
}

export function calcularTema(primaria: string, secundaria?: string | null): TemaCalculado {
  const p = paraHex(paraRgb(primaria));
  const s =
    secundaria && ehCorValida(secundaria)
      ? paraHex(paraRgb(secundaria))
      : misturar(p, BRANCO, 0.55);
  const avisos: Aviso[] = [];

  const destaqueClaro = ajustarContraste(p, SUPERFICIE_CLARA);
  const destaqueEscuro = ajustarContraste(p, SUPERFICIE_ESCURA);
  if (distancia(destaqueClaro, p) > 24) {
    avisos.push({
      cor: 'primaria',
      mensagem: `A cor primária ficaria ilegível em textos e botões sobre fundo claro. O app usa um tom mais escuro (${destaqueClaro}).`,
    });
  }

  const menu = misturar(p, '#000000', 0.78);
  const menuClaro = misturar(p, '#000000', 0.68);
  const acento = ajustarContraste(s, menu, CONTRASTE_AA, BRANCO);
  if (secundaria && distancia(acento, s) > 24) {
    avisos.push({
      cor: 'secundaria',
      mensagem: `A cor secundária tem pouco contraste com o menu. O app usa um tom mais claro (${acento}).`,
    });
  }

  return {
    primaria: p,
    secundaria: s,
    escala: escala(p),
    destaque: { claro: destaqueClaro, escuro: destaqueEscuro },
    textoSobreDestaque: { claro: textoSobre(destaqueClaro), escuro: textoSobre(destaqueEscuro) },
    menu,
    menuClaro,
    acentoNoMenu: acento,
    textoSobreAcento: textoSobre(acento),
    avisos,
  };
}

/**
 * Variáveis CSS do tema do clube. Só estas são escritas na raiz: as de status (`--status-*`,
 * `--cartao-*`) ficam de fora de propósito e nunca mudam com o clube.
 */
export function variaveisDoTema(t: TemaCalculado): Record<string, string> {
  const ld = (claro: string, escuro: string) => `light-dark(${claro}, ${escuro})`;
  const variaveis: Record<string, string> = {
    '--clube-primaria': t.primaria,
    '--clube-secundaria': t.secundaria,
    '--clube-texto-sobre-primaria': textoSobre(t.primaria),
    '--gf-destaque': ld(t.destaque.claro, t.destaque.escuro),
    '--gf-destaque-claro': t.acentoNoMenu,
    '--gf-texto-sobre-acento': t.textoSobreAcento,
    '--gf-gramado': t.menu,
    '--gf-gramado-claro': t.menuClaro,
    '--mat-sys-primary': ld(t.destaque.claro, t.destaque.escuro),
    '--mat-sys-on-primary': ld(t.textoSobreDestaque.claro, t.textoSobreDestaque.escuro),
    '--mat-sys-primary-container': ld(t.escala[100], t.escala[800]),
    '--mat-sys-on-primary-container': ld(
      ajustarContraste(t.escala[900], t.escala[100]),
      ajustarContraste(t.escala[100], t.escala[800]),
    ),
    // Botões de alternância selecionados e chips usam o container secundário.
    '--mat-sys-secondary-container': ld(t.escala[100], t.escala[800]),
    '--mat-sys-on-secondary-container': ld(
      ajustarContraste(t.escala[900], t.escala[100]),
      ajustarContraste(t.escala[100], t.escala[800]),
    ),
    '--mat-sys-inverse-primary': ld(t.escala[200], t.escala[700]),
    '--mat-sys-surface-tint': ld(t.destaque.claro, t.destaque.escuro),
  };
  for (const [tom, cor] of Object.entries(t.escala)) {
    variaveis[`--clube-primaria-${tom}`] = cor;
  }
  return variaveis;
}

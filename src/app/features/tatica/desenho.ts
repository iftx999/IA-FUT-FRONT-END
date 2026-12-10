import { Seta, VagaResposta } from '../../api/models';

/**
 * Contas do campo tático avançado (T034), sem tela: coordenadas, setas e o que muda de lugar. As
 * coordenadas são relativas ao campo, como nas vagas: x de 0 (lateral esquerda) a 100 (direita) e y
 * de 0 (próprio gol) a 100 (gol adversário).
 */
export interface Ponto {
  readonly x: number;
  readonly y: number;
}

/** Posição livre pela vaga. Vaga fora daqui fica no lugar da formação. */
export type Posicoes = Readonly<Record<number, Ponto>>;

export type FuncaoDaSeta = Seta['funcao'];

export const FUNCOES: readonly {
  readonly valor: FuncaoDaSeta;
  readonly rotulo: string;
  readonly cor: string;
  readonly tracejado: string;
}[] = [
  { valor: 'DESLOCAMENTO', rotulo: 'Deslocamento', cor: '#ffffff', tracejado: '' },
  { valor: 'APOIO', rotulo: 'Apoio', cor: '#a5f3cf', tracejado: '2.6 1.6' },
  // Pontos curtos, mas não de tamanho zero: em linha horizontal o Chrome não arredonda as pontas.
  { valor: 'MARCACAO', rotulo: 'Marcação', cor: '#ffc2a8', tracejado: '0.7 1.6' },
];

export function funcaoDaSeta(valor: FuncaoDaSeta) {
  return FUNCOES.find((f) => f.valor === valor) ?? FUNCOES[0];
}

/** Distância das bordas, em %, para o atleta e a ponta da seta não saírem do desenho. */
const MARGEM = 4;
/** Tamanho da seta criada por toque ou teclado, em % do campo. */
const SETA_PADRAO = 18;

function ajustar(valor: number): number {
  return Math.round(Math.min(100 - MARGEM, Math.max(MARGEM, valor)) * 100) / 100;
}

/** Traz o ponto para dentro do campo, com as duas casas que o servidor guarda. */
export function limitar(p: Ponto): Ponto {
  return { x: ajustar(p.x), y: ajustar(p.y) };
}

/** Do ponteiro (pixels da tela) para o campo. O ataque é para cima: o y é invertido. */
export function pontoNoCampo(
  ponteiro: { readonly clientX: number; readonly clientY: number },
  campo: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): Ponto {
  return limitar({
    x: ((ponteiro.clientX - campo.left) / campo.width) * 100,
    y: 100 - ((ponteiro.clientY - campo.top) / campo.height) * 100,
  });
}

/** As vagas da formação com as posições livres aplicadas. */
export function lugares(vagas: readonly VagaResposta[], posicoes: Posicoes): VagaResposta[] {
  return vagas.map((v, i) => (posicoes[i] ? { ...v, ...posicoes[i] } : v));
}

/** Seta nova sem arrastar: para a frente, ou para trás se o atleta já está perto do gol adversário. */
export function destinoPadrao(origem: Ponto): Ponto {
  const y = origem.y + SETA_PADRAO;
  return limitar({ x: origem.x, y: y > 100 - MARGEM ? origem.y - SETA_PADRAO : y });
}

/** A seta acompanha o atleta que mudou de lugar. */
export function transladar(seta: Seta, de: Ponto, para: Ponto): Seta {
  return { ...seta, ...limitar({ x: seta.x + para.x - de.x, y: seta.y + para.y - de.y }) };
}

/**
 * Depois de qualquer mudança no time: a seta de quem saiu dos titulares some e a de quem mudou de
 * lugar vai junto.
 */
export function acompanhar(
  setas: readonly Seta[],
  antes: ReadonlyMap<string, Ponto>,
  depois: ReadonlyMap<string, Ponto>,
): Seta[] {
  return setas.flatMap((s) => {
    const para = depois.get(s.atletaId);
    if (!para) return [];
    const de = antes.get(s.atletaId);
    return [de && (de.x !== para.x || de.y !== para.y) ? transladar(s, de, para) : s];
  });
}

/** Onde está cada titular. */
export function lugarDeCadaAtleta(
  titulares: readonly (string | null)[],
  vagas: readonly VagaResposta[],
): Map<string, Ponto> {
  const mapa = new Map<string, Ponto>();
  titulares.forEach((id, i) => {
    if (id && vagas[i]) mapa.set(id, { x: vagas[i].x, y: vagas[i].y });
  });
  return mapa;
}

/** Desenho do campo em unidades de 68 × 100, as do `Gramado`. */
export const LARGURA = 68;
export const ALTURA = 100;

export function noDesenho(p: Ponto): Ponto {
  return { x: (p.x * LARGURA) / 100, y: ALTURA - (p.y * ALTURA) / 100 };
}

export interface TracoDaSeta {
  /** Caminhos SVG, usados na tela e na imagem exportada. */
  readonly linha: string;
  readonly ponta: string;
  readonly cor: string;
  readonly tracejado: string;
}

/** Espaço entre o centro do atleta e o começo da seta. */
const RAIO = 5;

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * Linha e ponta da seta. A marcação termina em barra; as outras, em ponta de flecha: a função não
 * depende só da cor. Nulo quando o destino está em cima do atleta.
 */
export function tracoDaSeta(
  origem: Ponto,
  destino: Ponto,
  funcao: FuncaoDaSeta,
): TracoDaSeta | null {
  const a = noDesenho(origem);
  const b = noDesenho(destino);
  const distancia = Math.hypot(b.x - a.x, b.y - a.y);
  if (distancia < RAIO + 1.5) return null;
  const dx = (b.x - a.x) / distancia;
  const dy = (b.y - a.y) / distancia;
  const { cor, tracejado } = funcaoDaSeta(funcao);
  const inicio = `M${n(a.x + dx * RAIO)} ${n(a.y + dy * RAIO)}`;
  // Pontos de lado, perpendiculares à seta, a `recuo` do fim.
  const lado = (recuo: number, abertura: number) =>
    `${n(b.x - dx * recuo - dy * abertura)} ${n(b.y - dy * recuo + dx * abertura)}`;
  return funcao === 'MARCACAO'
    ? {
        linha: `${inicio}L${n(b.x)} ${n(b.y)}`,
        ponta: `M${lado(0, 2.2)}L${lado(0, -2.2)}`,
        cor,
        tracejado,
      }
    : {
        linha: `${inicio}L${n(b.x - dx * 2)} ${n(b.y - dy * 2)}`,
        ponta: `M${n(b.x)} ${n(b.y)}L${lado(2.8, 1.5)}L${lado(2.8, -1.5)}Z`,
        cor,
        tracejado,
      };
}

/** Diferença menor que isso, em % do campo, é ruído de arrastar, não mudança de posição. */
const TOLERANCIA = 3;

export interface TimeNoCampo {
  readonly titulares: readonly (string | null)[];
  readonly vagas: readonly VagaResposta[];
}

export interface MudancaDeLugar {
  readonly atletaId: string;
  /** "LE → ZAG" ou "VOL, mais à frente". */
  readonly descricao: string;
}

/** O que muda da primeira escalação para a segunda: quem só está numa delas e quem troca de lugar. */
export function compararTimes(
  a: TimeNoCampo,
  b: TimeNoCampo,
): { soNaPrimeira: string[]; soNaSegunda: string[]; mudaram: MudancaDeLugar[] } {
  const ids = (t: TimeNoCampo) => t.titulares.filter((id): id is string => id !== null);
  const mudaram: MudancaDeLugar[] = [];
  for (const id of ids(a)) {
    const de = a.vagas[a.titulares.indexOf(id)];
    const para = b.vagas[b.titulares.indexOf(id)];
    if (!de || !para) continue;
    const descricao = descreverMudanca(de, para);
    if (descricao) mudaram.push({ atletaId: id, descricao });
  }
  return {
    soNaPrimeira: ids(a).filter((id) => !b.titulares.includes(id)),
    soNaSegunda: ids(b).filter((id) => !a.titulares.includes(id)),
    mudaram,
  };
}

function descreverMudanca(de: VagaResposta, para: VagaResposta): string | null {
  if (de.rotulo !== para.rotulo) return `${de.rotulo} → ${para.rotulo}`;
  const dx = para.x - de.x;
  const dy = para.y - de.y;
  const sentidos: string[] = [];
  if (Math.abs(dy) >= TOLERANCIA) sentidos.push(dy > 0 ? 'mais à frente' : 'mais atrás');
  if (Math.abs(dx) >= TOLERANCIA) sentidos.push(dx > 0 ? 'mais à direita' : 'mais à esquerda');
  return sentidos.length > 0 ? `${de.rotulo}, ${sentidos.join(' e ')}` : null;
}

import { Seta, VagaResposta } from '../../api/models';
import { siglaPosicao } from '../elenco/rotulos';
import { ALTURA, FUNCOES, LARGURA, TracoDaSeta, noDesenho, tracoDaSeta } from './desenho';
import { JogadorEmCampo, nomeCurto } from './jogador';

/**
 * Imagem da escalação para compartilhar. Sai do clube, então leva só nome, posição e setas: nada de
 * status, cartões ou fadiga.
 */
export interface DadosDaImagem {
  readonly titulo: string;
  readonly detalhe: string;
  readonly vagas: readonly VagaResposta[];
  readonly jogadores: readonly (JogadorEmCampo | null)[];
  readonly setas: readonly Seta[];
}

const BORDA = 40;
const ESCALA = 1000 / LARGURA;
const ESCALA_DA_LEGENDA = 9;
const TOPO = 160;
const RODAPE = 90;
export const TAMANHO_DA_IMAGEM = {
  largura: 1000 + 2 * BORDA,
  altura: Math.round(TOPO + ALTURA * ESCALA + RODAPE),
};

const TITULO = '"Barlow Condensed", "Arial Narrow", sans-serif';
const TEXTO = 'Barlow, Arial, sans-serif';

/** As mesmas linhas do `Gramado`, nas mesmas unidades. */
const LINHAS_DO_CAMPO =
  'M2 2H66V98H2ZM2 50H66M15 2V17H53V2M25 2V7.5H43V2M15 98V83H53V98M25 98V92.5H43V98' +
  'M42.5 50A8.5 8.5 0 1 1 25.5 50A8.5 8.5 0 1 1 42.5 50';

export function desenharEscalacao(ctx: CanvasRenderingContext2D, d: DadosDaImagem): void {
  const { largura, altura } = TAMANHO_DA_IMAGEM;
  ctx.fillStyle = '#0f2a22';
  ctx.fillRect(0, 0, largura, altura);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 56px ${TITULO}`;
  ctx.fillText(d.titulo, BORDA, 78, largura - 2 * BORDA);
  ctx.fillStyle = '#b9d3c9';
  ctx.font = `500 28px ${TEXTO}`;
  ctx.fillText(d.detalhe, BORDA, 124, largura - 2 * BORDA);

  ctx.save();
  ctx.translate(BORDA, TOPO);
  ctx.scale(ESCALA, ESCALA);
  for (let faixa = 0; faixa < 10; faixa++) {
    ctx.fillStyle = faixa % 2 === 0 ? '#2f6b45' : '#2a6340';
    ctx.fillRect(0, faixa * 10, LARGURA, 10.05);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 0.35;
  ctx.stroke(new Path2D(LINHAS_DO_CAMPO));
  for (const s of d.setas) {
    const vaga = d.vagas[d.jogadores.findIndex((j) => j?.id === s.atletaId)];
    const traco = vaga && tracoDaSeta(vaga, s, s.funcao);
    if (traco) desenharTraco(ctx, traco);
  }
  ctx.restore();

  d.vagas.forEach((vaga, i) => {
    const p = noDesenho(vaga);
    desenharAtleta(ctx, BORDA + p.x * ESCALA, TOPO + p.y * ESCALA, d.jogadores[i], vaga.rotulo);
  });
  desenharLegenda(ctx, d.setas);
}

function desenharTraco(ctx: CanvasRenderingContext2D, t: TracoDaSeta, sombra = true): void {
  const linha = new Path2D(t.linha);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.7;
  if (sombra) ctx.stroke(linha);
  ctx.setLineDash(t.tracejado ? t.tracejado.split(' ').map(Number) : []);
  ctx.strokeStyle = t.cor;
  ctx.fillStyle = t.cor;
  ctx.lineWidth = 0.8;
  ctx.stroke(linha);
  ctx.setLineDash([]);
  const ponta = new Path2D(t.ponta);
  ctx.lineWidth = 0.7;
  ctx.fill(ponta);
  ctx.stroke(ponta);
}

function desenharAtleta(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  jogador: JogadorEmCampo | null,
  rotulo: string,
): void {
  const raio = 50;
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, 2 * Math.PI);
  ctx.fillStyle = jogador ? '#0f2a22' : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.setLineDash(jogador ? [] : [10, 8]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 38px ${TITULO}`;
  ctx.fillText(jogador ? siglaPosicao(jogador.posicao) : rotulo, x, y + 2);
  if (!jogador) return;
  const nome = nomeCurto(jogador.nome);
  ctx.font = `600 26px ${TEXTO}`;
  const largura = ctx.measureText(nome).width + 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - largura / 2, y + raio + 6, largura, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(nome, x, y + raio + 25);
}

function desenharLegenda(ctx: CanvasRenderingContext2D, setas: readonly Seta[]): void {
  const y = TAMANHO_DA_IMAGEM.altura - 42;
  let x = BORDA;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const f of FUNCOES.filter((f) => setas.some((s) => s.funcao === f.valor))) {
    ctx.save();
    ctx.translate(x, y - 50 * ESCALA_DA_LEGENDA);
    ctx.scale(ESCALA_DA_LEGENDA, ESCALA_DA_LEGENDA);
    // Seta deitada: o traço recua o raio do atleta, então a origem fica antes do começo.
    const traco = tracoDaSeta({ x: -6, y: 50 }, { x: 16, y: 50 }, f.valor);
    if (traco) desenharTraco(ctx, traco, false);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `500 28px ${TEXTO}`;
    ctx.fillText(f.rotulo, x + 122, y + 1);
    x += 122 + ctx.measureText(f.rotulo).width + 48;
  }
}

/** Gera o PNG no próprio navegador: a escalação não passa por nenhum outro serviço. */
export async function gerarImagem(d: DadosDaImagem): Promise<Blob> {
  // As fontes da tela só entram no canvas depois de carregadas; sem elas, vai a fonte do sistema.
  await Promise.allSettled([
    document.fonts?.load(`700 40px ${TITULO}`),
    document.fonts?.load(`600 26px ${TEXTO}`),
    document.fonts?.load(`500 28px ${TEXTO}`),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = TAMANHO_DA_IMAGEM.largura;
  canvas.height = TAMANHO_DA_IMAGEM.altura;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');
  desenharEscalacao(ctx, d);
  return new Promise((resolver, rejeitar) =>
    canvas.toBlob((b) => (b ? resolver(b) : rejeitar(new Error('imagem não gerada'))), 'image/png'),
  );
}

/** No celular abre o menu de compartilhar; onde não houver, baixa o arquivo. */
export async function compartilharOuBaixar(imagem: Blob, nome: string): Promise<void> {
  const arquivo = new File([imagem], nome, { type: 'image/png' });
  const toque = window.matchMedia?.('(pointer: coarse)').matches;
  if (toque && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] });
      return;
    } catch (e) {
      // Fechar o menu de compartilhar não é erro nem pedido de baixar.
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(imagem);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

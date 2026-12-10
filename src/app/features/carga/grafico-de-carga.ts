import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { diaEMes, diasDoPeriodo, numero } from './periodo';

export interface DiaDeCarga {
  readonly data: string;
  readonly carga: number;
  readonly sessoes: number;
  readonly minutosJogados: number;
}

/** Largura inicial; depois segue a do contêiner, para o texto não escalar com o desenho. */
const LARGURA_INICIAL = 720;
const LARGURA_MINIMA = 280;
const ALTURA = 200;
const MARGEM = { topo: 12, direita: 8, base: 40, esquerda: 44 };

/**
 * Barras da carga de treino por dia (uma série, sem legenda). Dias de jogo ficam marcados abaixo do
 * eixo, sem segunda escala. Passe o mouse ou o foco numa barra para ver o valor. A lista de sessões
 * da página é a visão em tabela do mesmo dado.
 */
@Component({
  selector: 'app-grafico-de-carga',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grafico-de-carga.html',
  styleUrl: './grafico-de-carga.scss',
})
export class GraficoDeCarga {
  readonly de = input.required<string>();
  readonly ate = input.required<string>();
  readonly sessoes = input.required<readonly { data: string; carga: number }[]>();
  readonly jogos = input.required<readonly { data: string; minutos: number }[]>();

  protected readonly largura = signal(LARGURA_INICIAL);
  protected readonly altura = ALTURA;
  protected readonly margem = MARGEM;
  protected readonly numero = numero;
  protected readonly diaEMes = diaEMes;
  protected readonly ativo = signal<number | null>(null);

  protected readonly dias = computed<DiaDeCarga[]>(() =>
    diasDoPeriodo(this.de(), this.ate()).map((data) => {
      const doDia = this.sessoes().filter((s) => s.data === data);
      return {
        data,
        carga: doDia.reduce((t, s) => t + s.carga, 0),
        sessoes: doDia.length,
        minutosJogados: this.jogos()
          .filter((j) => j.data === data)
          .reduce((t, j) => t + j.minutos, 0),
      };
    }),
  );

  protected readonly diaAtivo = computed(() => {
    const indice = this.ativo();
    return indice === null ? null : { indice, dia: this.dias()[indice] };
  });

  /** Topo do eixo: múltiplo "redondo" acima do maior dia. */
  protected readonly maximo = computed(() => {
    const maior = Math.max(0, ...this.dias().map((d) => d.carga));
    if (maior === 0) return 100;
    const potencia = 10 ** Math.floor(Math.log10(maior));
    const passo =
      [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p * 4 >= maior) ?? potencia * 10;
    return passo * 4;
  });

  protected readonly grade = computed(() => [0, 1, 2, 3, 4].map((i) => (this.maximo() / 4) * i));

  private readonly passo = computed(
    () => (this.largura() - MARGEM.esquerda - MARGEM.direita) / Math.max(1, this.dias().length),
  );
  protected readonly larguraBarra = computed(() => Math.max(2, Math.min(28, this.passo() - 4)));
  /** Com muitos dias, só alguns rótulos de data cabem. */
  protected readonly cadaQuantosRotulos = computed(() =>
    Math.ceil(this.dias().length / Math.max(4, Math.floor(this.largura() / 64))),
  );

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(([e]) => {
        const w = Math.round(e.contentRect.width);
        if (w > 0) this.largura.set(Math.max(LARGURA_MINIMA, w));
      });
      observador.observe(host);
      destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  protected x(i: number): number {
    return MARGEM.esquerda + this.passo() * i + this.passo() / 2;
  }

  protected y(valor: number): number {
    const util = ALTURA - MARGEM.topo - MARGEM.base;
    return MARGEM.topo + util - (valor / this.maximo()) * util;
  }

  /** Barra com topo arredondado (4px) e base reta, presa ao eixo. */
  protected barra(i: number, valor: number): string {
    const w = this.larguraBarra();
    const x0 = this.x(i) - w / 2;
    const base = this.y(0);
    const topo = this.y(valor);
    const r = Math.min(4, w / 2, base - topo);
    return (
      `M${x0},${base} V${topo + r} Q${x0},${topo} ${x0 + r},${topo} ` +
      `H${x0 + w - r} Q${x0 + w},${topo} ${x0 + w},${topo + r} V${base} Z`
    );
  }

  protected descricao(d: DiaDeCarga): string {
    const partes = [`${diaEMes(d.data)}: carga ${numero(d.carga)}`];
    if (d.sessoes > 1) partes.push(`${d.sessoes} sessões`);
    if (d.minutosJogados > 0) partes.push(`jogo, ${d.minutosJogados} min`);
    return partes.join(', ');
  }
}

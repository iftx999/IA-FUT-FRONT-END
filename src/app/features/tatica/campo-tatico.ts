import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Seta, VagaResposta } from '../../api/models';
import {
  Ponto,
  destinoPadrao,
  funcaoDaSeta,
  limitar,
  pontoNoCampo,
  tracoDaSeta,
  transladar,
} from './desenho';
import { Gramado } from './gramado';
import { Jogador, JogadorEmCampo } from './jogador';

/** Atleta solto (arrastado ou tocado) numa vaga do campo. */
export interface SoltarNaVaga {
  readonly atletaId: string;
  readonly vaga: number;
}

/** O que o arrastar faz no campo: trocar de vaga, posicionar livre ou desenhar setas (T034). */
export type Ferramenta = 'escalar' | 'mover' | 'setas';

/** Um gesto em andamento: só vira mudança ao soltar. */
interface Gesto {
  readonly tipo: 'atleta' | 'seta-nova' | 'ponta';
  /** Vaga do atleta, ou índice da seta quando o gesto é na ponta. */
  readonly indice: number;
  readonly ponteiro: number;
  readonly inicio: { readonly clientX: number; readonly clientY: number };
  readonly ponto: Ponto;
  readonly arrastou: boolean;
}

/** Movimento menor que isso, em pixels, é toque. */
const MINIMO_PARA_ARRASTAR = 5;
const PASSOS_DO_TECLADO: Readonly<Record<string, Ponto>> = {
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/**
 * Campo tático: as vagas nas coordenadas recebidas (da formação ou livres), com o ataque para cima,
 * e as setas de movimentação. Apresentação pura: recebe tudo e emite o que o usuário fez. Para
 * escalar, cada vaga é uma lista de arrastar (CDK) ligada ao banco pelo cdkDropListGroup da página;
 * para posicionar e desenhar, usa eventos de ponteiro (mouse, toque e caneta) e o teclado.
 */
@Component({
  selector: 'app-campo-tatico',
  imports: [CdkDropList, CdkDrag, Gramado, Jogador],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campo-tatico.html',
  styleUrl: './campo-tatico.scss',
})
export class CampoTatico {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly vagas = input.required<readonly VagaResposta[]>();
  readonly jogadores = input.required<readonly (JogadorEmCampo | null)[]>();
  readonly setas = input<readonly Seta[]>([]);
  readonly editavel = input(false);
  readonly ferramenta = input<Ferramenta>('escalar');
  readonly selecionado = input<string | null>(null);
  readonly compacto = input(false);
  readonly rotulo = input('Campo tático, ataque para cima');
  /** Prefixo dos ids das listas, para dois campos na mesma página (atual e anterior). */
  readonly prefixo = input('vaga');

  readonly soltar = output<SoltarNaVaga>();
  readonly tocar = output<number>();
  readonly posicionar = output<{ readonly vaga: number; readonly ponto: Ponto }>();
  readonly desenhar = output<{ readonly atletaId: string; readonly destino: Ponto }>();
  readonly ajustarSeta = output<{ readonly indice: number; readonly destino: Ponto }>();
  readonly removerSeta = output<number>();

  private readonly gesto = signal<Gesto | null>(null);
  /** O gesto já foi atendido: o `click` que vier do mesmo ponteiro é repetição. */
  private atendidoPeloPonteiro = false;

  protected readonly escalando = computed(() => this.editavel() && this.ferramenta() === 'escalar');
  protected readonly movendo = computed(() => this.editavel() && this.ferramenta() === 'mover');
  protected readonly desenhando = computed(() => this.editavel() && this.ferramenta() === 'setas');

  /** As vagas como aparecem agora, com o atleta que está sendo arrastado. */
  protected readonly vagasNaTela = computed(() => {
    const g = this.gesto();
    return g?.tipo === 'atleta' && g.arrastou
      ? this.vagas().map((v, i) => (i === g.indice ? { ...v, ...g.ponto } : v))
      : this.vagas();
  });

  protected readonly setasNaTela = computed(() => {
    const g = this.gesto();
    const originais = this.vagas();
    const agora = this.vagasNaTela();
    const ocupantes = this.jogadores();
    const vagaDe = (id: string) => ocupantes.findIndex((j) => j?.id === id);
    const lista = this.setas().map((s, indice) => {
      const vaga = vagaDe(s.atletaId);
      if (vaga < 0 || !agora[vaga]) return null;
      let seta = s;
      if (g?.arrastou && g.tipo === 'ponta' && g.indice === indice) seta = { ...s, ...g.ponto };
      if (agora[vaga] !== originais[vaga]) seta = transladar(s, originais[vaga], agora[vaga]);
      const quem = ocupantes[vaga]!.nome;
      return {
        indice,
        ponto: { x: seta.x, y: seta.y },
        traco: tracoDaSeta(agora[vaga], seta, seta.funcao),
        descricao: `${funcaoDaSeta(seta.funcao).rotulo} de ${quem}`,
      };
    });
    return lista.filter((s): s is NonNullable<typeof s> => s !== null);
  });

  /** A seta que está sendo puxada do atleta, antes de soltar. */
  protected readonly setaNova = computed(() => {
    const g = this.gesto();
    return g?.tipo === 'seta-nova' && g.arrastou
      ? tracoDaSeta(this.vagas()[g.indice], g.ponto, 'DESLOCAMENTO')
      : null;
  });

  protected soltou(evento: CdkDragDrop<number, unknown, string>, vaga: number): void {
    this.soltar.emit({ atletaId: evento.item.data, vaga });
  }

  protected comecar(e: PointerEvent, indice: number, tipo: 'atleta' | 'ponta'): void {
    this.atendidoPeloPonteiro = false;
    if (e.button !== 0 || this.gesto() || !(this.movendo() || this.desenhando())) return;
    const onde = tipo === 'ponta' ? this.setas()[indice] : this.vagas()[indice];
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.gesto.set({
      tipo: tipo === 'atleta' && this.desenhando() ? 'seta-nova' : tipo,
      indice,
      ponteiro: e.pointerId,
      inicio: { clientX: e.clientX, clientY: e.clientY },
      ponto: { x: onde.x, y: onde.y },
      arrastou: false,
    });
  }

  protected arrastar(e: PointerEvent): void {
    const g = this.gesto();
    if (!g || g.ponteiro !== e.pointerId) return;
    const andou = Math.hypot(e.clientX - g.inicio.clientX, e.clientY - g.inicio.clientY);
    if (!g.arrastou && andou < MINIMO_PARA_ARRASTAR) return;
    this.gesto.set({ ...g, arrastou: true, ponto: this.pontoDoGesto(g, e) });
  }

  protected terminar(e: PointerEvent): void {
    const g = this.gesto();
    if (!g || g.ponteiro !== e.pointerId) return;
    this.gesto.set(null);
    this.atendidoPeloPonteiro = true;
    if (!g.arrastou) {
      // No celular nem todo toque vira `click`: o toque simples é resolvido aqui.
      if (g.tipo === 'seta-nova') this.desenharPadrao(g.indice);
      return;
    }
    if (g.tipo === 'atleta') {
      this.posicionar.emit({ vaga: g.indice, ponto: g.ponto });
    } else if (g.tipo === 'ponta') {
      this.ajustarSeta.emit({ indice: g.indice, destino: g.ponto });
    } else {
      const quem = this.jogadores()[g.indice];
      // Solta em cima do próprio atleta: desistiu.
      if (quem && tracoDaSeta(this.vagas()[g.indice], g.ponto, 'DESLOCAMENTO')) {
        this.desenhar.emit({ atletaId: quem.id, destino: g.ponto });
      }
    }
  }

  /** O sistema interrompeu o gesto (rolagem, ligação): nada muda. */
  protected cancelar(): void {
    this.gesto.set(null);
  }

  /** Clique para escalar ou, em qualquer ferramenta, Enter (`detail` 0 é teclado). */
  protected tocou(e: MouseEvent, vaga: number): void {
    const repetido = this.atendidoPeloPonteiro && e.detail > 0;
    this.atendidoPeloPonteiro = false;
    if (repetido) return;
    if (this.desenhando()) {
      this.desenharPadrao(vaga);
    } else if (!this.movendo()) {
      this.tocar.emit(vaga);
    }
  }

  private desenharPadrao(vaga: number): void {
    const quem = this.jogadores()[vaga];
    if (quem) {
      this.desenhar.emit({ atletaId: quem.id, destino: destinoPadrao(this.vagas()[vaga]) });
    }
  }

  protected teclaNoAtleta(e: KeyboardEvent, vaga: number): void {
    const passo = this.movendo() ? this.passo(e) : null;
    if (passo) this.posicionar.emit({ vaga, ponto: somar(this.vagas()[vaga], passo) });
  }

  protected teclaNaPonta(e: KeyboardEvent, indice: number): void {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.removerSeta.emit(indice);
      return;
    }
    const passo = this.passo(e);
    if (passo) this.ajustarSeta.emit({ indice, destino: somar(this.setas()[indice], passo) });
  }

  private passo(e: KeyboardEvent): Ponto | null {
    const p = PASSOS_DO_TECLADO[e.key];
    if (!p) return null;
    e.preventDefault();
    const vezes = e.shiftKey ? 5 : 1;
    return { x: p.x * vezes, y: p.y * vezes };
  }

  private pontoDoGesto(g: Gesto, e: PointerEvent): Ponto {
    const campo = this.elemento.nativeElement.querySelector('.campo')!.getBoundingClientRect();
    if (g.tipo === 'seta-nova') return pontoNoCampo(e, campo);
    // Segue o deslocamento, não o ponteiro: quem pega pela borda não vê o atleta pular.
    const de = g.tipo === 'atleta' ? this.vagas()[g.indice] : this.setas()[g.indice];
    return limitar({
      x: de.x + ((e.clientX - g.inicio.clientX) / campo.width) * 100,
      y: de.y - ((e.clientY - g.inicio.clientY) / campo.height) * 100,
    });
  }
}

function somar(a: Ponto, b: Ponto): Ponto {
  return limitar({ x: a.x + b.x, y: a.y + b.y });
}

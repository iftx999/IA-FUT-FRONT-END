import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icone } from '../../compartilhado/icone';
import { Fadiga, classeDoNivel, textoDaFadiga } from '../fadiga/rotulos';
import { Posicao, StatusAtleta, siglaPosicao, status } from '../elenco/rotulos';

/** O que o campo precisa saber de um atleta: identificação, status, amarelos e fadiga. Nada clínico. */
export interface JogadorEmCampo {
  readonly id: string;
  readonly nome: string;
  readonly posicao: Posicao;
  /** Nulo para atleta que não está mais no elenco ativo (escalações antigas). */
  readonly status: StatusAtleta | null;
  readonly amarelos: number;
  readonly fadiga: Fadiga;
}

/** Nome que cabe embaixo do círculo: "Weverton P." para nomes longos. */
export function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  if (nome.length <= 13 || partes.length < 2) return nome;
  return `${partes[0]} ${partes[partes.length - 1][0]}.`;
}

/**
 * Atleta no campo: círculo com a sigla da posição, anel de fadiga (baixa, média, alta tracejada ou
 * apagado quando não calculada), selo de amarelos acumulados e ícone de status quando indisponível ou
 * em atenção.
 */
@Component({
  selector: 'app-jogador',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="disco" [class]="grupo() + ' ' + anel()">
      <span class="sigla">{{ sigla() }}</span>
      @if (jogador().amarelos > 0) {
        <span
          class="amarelos"
          [class.pendurado]="jogador().status === 'PENDURADO'"
          [attr.aria-label]="jogador().amarelos + ' amarelo(s) acumulado(s)'"
          >{{ jogador().amarelos }}</span
        >
      }
      @if (icone(); as i) {
        <span class="status" [class]="jogador().status" [attr.aria-label]="rotuloStatus()">
          <app-icone [nome]="i" />
        </span>
      }
    </span>
    <span class="nome" [title]="jogador().nome"
      >{{ nome().primeiro }}<span class="resto">{{ nome().resto }}</span></span
    >
  `,
  styleUrl: './jogador.scss',
  host: {
    '[attr.title]': 'descricao()',
  },
})
export class Jogador {
  readonly jogador = input.required<JogadorEmCampo>();

  protected readonly sigla = computed(() => siglaPosicao(this.jogador().posicao));
  /** Em campo muito estreito só cabe o primeiro nome. */
  protected readonly nome = computed(() => {
    const curto = nomeCurto(this.jogador().nome);
    const espaco = curto.indexOf(' ');
    return espaco < 0
      ? { primeiro: curto, resto: '' }
      : { primeiro: curto.slice(0, espaco), resto: curto.slice(espaco) };
  });
  protected readonly grupo = computed(() => {
    const s = this.jogador().status;
    return s ? status(s).grupo : 'neutro';
  });
  protected readonly rotuloStatus = computed(() => {
    const s = this.jogador().status;
    return s ? status(s).rotulo : 'Fora do elenco ativo';
  });
  protected readonly icone = computed(() => {
    switch (this.jogador().status) {
      case 'LESIONADO':
      case 'EM_RETORNO':
        return 'medico' as const;
      case 'SUSPENSO':
        return 'cartao' as const;
      default:
        return null;
    }
  });
  protected readonly anel = computed(() => classeDoNivel(this.jogador().fadiga.nivel));
  protected readonly descricao = computed(
    () =>
      `${this.jogador().nome} · ${this.rotuloStatus()} · ${textoDaFadiga(this.jogador().fadiga)}`,
  );
}

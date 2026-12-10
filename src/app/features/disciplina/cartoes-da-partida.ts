import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  DestroyRef,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { lancarCartao } from '../../api/fn/disciplina/lancar-cartao';
import { listarCartoesDaPartida } from '../../api/fn/disciplina/listar-cartoes-da-partida';
import { removerCartao } from '../../api/fn/disciplina/remover-cartao';
import {
  AtletaResposta,
  CartaoResposta,
  OrigemDeDadoResposta,
  PartidaResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ElencoAtivo } from '../elenco/elenco-ativo';
import { OrigensDosDados } from '../fatos/origens';
import { SeloOrigem } from '../fatos/selo-origem';
import { siglaPosicao } from '../elenco/rotulos';
import { Cartao } from './cartao';
import { TIPOS_DE_CARTAO, TipoCartao, rotuloCartao, rotuloMinuto } from './rotulos';

/** Mesmo limite do back (Cartao.MINUTO_MAXIMO): cobre prorrogação e acréscimos. */
const MINUTO_MAXIMO = 150;

/**
 * Cartões dos atletas do clube numa partida, com lançamento e remoção para quem edita. O back só
 * aceita cartão em partida do clube em andamento ou encerrada e confere as regras da partida.
 */
@Component({
  selector: 'app-cartoes-da-partida',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatIconButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
    Cartao,
    SeloOrigem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cartoes-da-partida.html',
  styleUrl: './cartoes-da-partida.scss',
})
export class CartoesDaPartida {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly elencoAtivo = inject(ElencoAtivo);
  private readonly origensDosDados = inject(OrigensDosDados);
  private readonly destruir = inject(DestroyRef);

  readonly partida = input.required<PartidaResposta>();
  readonly timeDoClube = input<string | null>(null);
  readonly podeEditar = input(false);

  protected readonly tipos = TIPOS_DE_CARTAO;
  protected readonly rotuloCartao = rotuloCartao;
  protected readonly rotuloMinuto = rotuloMinuto;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly minutoMaximo = MINUTO_MAXIMO;

  protected readonly cartoes = signal<CartaoResposta[] | null>(null);
  /** Selo dos cartões importados de fonte externa (T014), por id do cartão. */
  protected readonly origens = signal<Map<string, OrigemDeDadoResposta>>(new Map());
  protected readonly atletas = signal<AtletaResposta[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly doClube = computed(() => {
    const p = this.partida();
    const time = this.timeDoClube();
    return time !== null && (p.mandante.id === time || p.visitante.id === time);
  });
  protected readonly aceitaCartao = computed(
    () => this.partida().situacao === 'EM_ANDAMENTO' || this.partida().situacao === 'ENCERRADA',
  );
  protected readonly podeLancar = computed(
    () => this.podeEditar() && this.doClube() && this.aceitaCartao(),
  );
  protected readonly contagem = computed(() => {
    const lista = this.cartoes() ?? [];
    return {
      amarelos: lista.filter((c) => c.tipo === 'AMARELO').length,
      vermelhos: lista.filter((c) => c.tipo === 'VERMELHO').length,
    };
  });

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    atletaId: ['', [Validators.required]],
    tipo: ['AMARELO' as TipoCartao, [Validators.required]],
    minuto: [null as number | null, [Validators.min(0), Validators.max(MINUTO_MAXIMO)]],
  });

  constructor() {
    effect(() => {
      const id = this.partida().id;
      untracked(() => this.carregar(id));
    });
    effect(() => {
      if (this.podeLancar() && untracked(this.atletas).length === 0) {
        untracked(() =>
          this.elencoAtivo.carregar().subscribe({ next: (p) => this.atletas.set(p.itens) }),
        );
      }
    });
  }

  protected lancar(): void {
    const f = this.formulario.getRawValue();
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    this.erro.set(null);
    lancarCartao(this.http, this.raiz, {
      partidaId: this.partida().id,
      body: { atletaId: f.atletaId, tipo: f.tipo, minuto: f.minuto ?? null },
    }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.avisos.open(`${rotuloCartao(f.tipo)} lançado.`, 'Fechar', { duration: 4000 });
        this.formulario.reset();
        this.carregar(this.partida().id);
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          e.status === 400 && detalhe
            ? `Não foi possível lançar: ${detalhe}.`
            : 'Não foi possível lançar o cartão. Tente de novo.',
        );
      },
    });
  }

  protected remover(cartao: CartaoResposta): void {
    this.salvando.set(true);
    removerCartao(this.http, this.raiz, { id: cartao.id }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.avisos.open('Cartão removido.', 'Fechar', { duration: 4000 });
        this.carregar(this.partida().id);
      },
      error: () => {
        this.salvando.set(false);
        this.avisos.open('Não foi possível remover o cartão.', 'Fechar', { duration: 6000 });
      },
    });
  }

  private carregar(partidaId: string): void {
    listarCartoesDaPartida(this.http, this.raiz, { partidaId }).subscribe({
      next: (r) => {
        this.cartoes.set(r.body.itens);
        this.origensDosDados
          .de(r.body.itens.map((c) => c.id))
          .pipe(takeUntilDestroyed(this.destruir))
          .subscribe({
            next: (m) => this.origens.set(m),
            error: () => this.origens.set(new Map()),
          });
      },
      error: () => this.cartoes.set([]),
    });
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterEscalacaoProvavelDoAdversario } from '../../api/fn/adversario/obter-escalacao-provavel-do-adversario';
import { Icone } from '../../compartilhado/icone';
import { telaExplicaO403 } from '../../core/auth/interceptor';
import {
  FonteDaAfirmacao,
  GRUPO_DO_SELO,
  LEGENDA_DOS_SELOS,
  ROTULO_DO_SELO,
} from '../adversario/relatorio-modelo';
import { SeloDaAfirmacaoComponente } from '../adversario/selo-da-afirmacao';
import { dataPorExtenso } from '../calendario/datas';
import {
  EXPLICACAO_DA_BASE,
  EscalacaoProvavel,
  GRUPO_DO_STATUS,
  JogadorProvavel,
  ROTULO_DO_STATUS,
  fontesDe,
  indiceDosFatos,
  sigla,
  textoDoUso,
  textoDosCartoes,
} from './adversario-em-campo';
import { Gramado } from './gramado';
import { nomeCurto } from './jogador';

/**
 * Escalação provável do adversário no campo (T029): formação, titulares com selo de confiança, cartões e
 * status, banco, quem está fora e o que mudou desde o último jogo. Só leitura. Sem escalação nas fontes
 * mostra "sem dado", nunca um time montado por palpite. Fadiga do adversário não existe: "sem dado".
 */
@Component({
  selector: 'app-escalacao-do-adversario',
  imports: [Gramado, Icone, MatButton, SeloDaAfirmacaoComponente],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escalacao-do-adversario.html',
  styleUrl: './escalacao-do-adversario.scss',
})
export class EscalacaoDoAdversario {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly partidaId = input.required<string>();

  protected readonly escalacao = signal<EscalacaoProvavel | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<{ texto: string; tentar: boolean } | null>(null);
  /** Índice do titular aberto no cartão embaixo do campo. */
  protected readonly aberto = signal<number | null>(null);
  private readonly tentativa = signal(0);

  protected readonly legenda = LEGENDA_DOS_SELOS;
  protected readonly grupoDoSelo = GRUPO_DO_SELO;
  protected readonly rotuloDoSelo = ROTULO_DO_SELO;
  protected readonly rotuloDoStatus = ROTULO_DO_STATUS;
  protected readonly grupoDoStatus = GRUPO_DO_STATUS;
  protected readonly explicacao = EXPLICACAO_DA_BASE;
  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly nomeCurto = nomeCurto;
  protected readonly sigla = sigla;
  protected readonly cartoes = textoDosCartoes;
  protected readonly uso = textoDoUso;

  private readonly indice = computed(() => {
    const e = this.escalacao();
    return e ? indiceDosFatos(e) : new Map<string, FonteDaAfirmacao>();
  });
  protected readonly jogadorAberto = computed<JogadorProvavel | null>(() => {
    const i = this.aberto();
    return i === null ? null : (this.escalacao()?.titulares[i] ?? null);
  });
  /** Por que os cartões não aparecem, quando o motivo vale para o time todo. */
  protected readonly semCartoes = computed(() => {
    const motivos = new Set(
      this.escalacao()
        ?.titulares.filter((j) => j.nome !== null)
        .map((j) => j.cartoesSemDado),
    );
    return motivos.size === 1 ? [...motivos][0] : null;
  });

  constructor() {
    const pedido = computed(() => ({ partidaId: this.partidaId(), tentativa: this.tentativa() }));
    toObservable(pedido)
      .pipe(
        tap(() => {
          this.carregando.set(true);
          this.erro.set(null);
          this.escalacao.set(null);
          this.aberto.set(null);
        }),
        switchMap(({ partidaId }) =>
          obterEscalacaoProvavelDoAdversario(
            this.http,
            this.raiz,
            { partidaId },
            telaExplicaO403(),
          ).pipe(
            map((r) => r.body as EscalacaoProvavel),
            catchError((e: HttpErrorResponse) => {
              this.erro.set(
                e.status === 403
                  ? {
                      texto:
                        'Seu perfil não vê a escalação do adversário. O gestor libera em Clube, junto com o relatório do adversário.',
                      tentar: false,
                    }
                  : {
                      texto: 'Não foi possível carregar a escalação do adversário.',
                      tentar: true,
                    },
              );
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.escalacao.set(e);
        this.carregando.set(false);
      });
  }

  protected tentarDeNovo(): void {
    this.tentativa.update((n) => n + 1);
  }

  protected abrir(i: number): void {
    this.aberto.update((atual) => (atual === i ? null : i));
  }

  protected fontes(item: Parameters<typeof fontesDe>[0]): FonteDaAfirmacao[] {
    return fontesDe(item, this.indice());
  }

  /** Para leitores de tela: "DEF: Léo Ortiz. Não confirmado. Pendurado". */
  protected descricao(j: JogadorProvavel): string {
    if (j.nome === null) return `${sigla(j)}: vaga em aberto. ${j.observacao ?? ''}`;
    const partes = [`${sigla(j)}: ${j.nome}`, j.rotuloDoSelo];
    if (j.status) partes.push(ROTULO_DO_STATUS[j.status]);
    return partes.join('. ');
  }
}

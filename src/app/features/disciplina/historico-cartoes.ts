import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarCartoesDoAtleta } from '../../api/fn/disciplina/listar-cartoes-do-atleta';
import { CartaoResposta } from '../../api/models';
import { blocoDeData } from '../calendario/datas';
import { rotuloRodada } from '../calendario/rotulos';
import { Cartao } from './cartao';
import { rotuloCartao, rotuloMinuto } from './rotulos';

/** Quantos cartões o histórico mostra; o total vem da API. */
const TAMANHO = 20;

/** Histórico de cartões do atleta, do mais recente. Visível a todos os perfis (não é dado clínico). */
@Component({
  selector: 'app-historico-cartoes',
  imports: [RouterLink, Cartao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="painel" aria-labelledby="titulo-historico-cartoes">
      <div class="painel-titulo">
        <h2 id="titulo-historico-cartoes">Cartões</h2>
        <span class="totais" aria-label="Totais no histórico">
          <span><app-cartao tipo="AMARELO" />{{ contagem().amarelos }}</span>
          <span><app-cartao tipo="VERMELHO" />{{ contagem().vermelhos }}</span>
        </span>
      </div>
      @if (cartoes(); as lista) {
        <ol>
          @for (c of lista; track c.id) {
            <li>
              <span class="data">
                <strong>{{ bloco(c.partida.dataHora).dia }}</strong>
                {{ bloco(c.partida.dataHora).mes }}
              </span>
              <app-cartao [tipo]="c.tipo" tamanho="medio" />
              <span class="jogo">
                <a [routerLink]="['/calendario/partidas', c.partida.id]"
                  >{{ c.partida.mandante.nome }} × {{ c.partida.visitante.nome }}</a
                >
                <span>{{ c.partida.competicao.nome }} · {{ rotuloRodada(c.partida.rodada) }}</span>
              </span>
              <span class="minuto" [attr.aria-label]="rotuloCartao(c.tipo)">{{
                rotuloMinuto(c.minuto)
              }}</span>
            </li>
          } @empty {
            <li class="vazio">Nenhum cartão registrado.</li>
          }
        </ol>
        @if (total() > lista.length) {
          <p class="nota">Mostrando os {{ lista.length }} mais recentes de {{ total() }}.</p>
        }
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      margin-top: 1.25rem;
    }
    .totais {
      display: flex;
      gap: 0.875rem;
    }
    .totais span {
      display: inline-flex;
      gap: 0.375rem;
      align-items: center;
      font-family: var(--gf-fonte-titulo);
      font-size: 1.25rem;
      font-weight: 700;
    }
    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      gap: 1rem;
      align-items: center;
      padding: 0.75rem 1.5rem;
    }
    li + li {
      border-top: 1px solid var(--gf-borda-suave);
    }
    .data {
      display: grid;
      place-items: center;
      width: 3rem;
      padding: 0.25rem 0;
      font-size: 0.75rem;
      line-height: 1.1;
      color: var(--gf-tinta-suave);
      text-transform: uppercase;
      background: var(--gf-superficie-suave);
      border-radius: 0.5rem;
    }
    .data strong {
      font-family: var(--gf-fonte-titulo);
      font-size: 1.25rem;
      color: var(--gf-tinta);
    }
    .jogo {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .jogo a {
      overflow: hidden;
      font-weight: 600;
      color: var(--gf-tinta);
      text-decoration: none;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .jogo a:hover {
      text-decoration: underline;
    }
    .jogo span {
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
    }
    .minuto {
      font-family: var(--gf-fonte-titulo);
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--gf-tinta-suave);
    }
    .vazio {
      justify-content: center;
      padding: 1.5rem;
      color: var(--gf-tinta-suave);
    }
    .nota {
      margin: 0;
      padding: 0.75rem 1.5rem;
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
      border-top: 1px solid var(--gf-borda-suave);
    }
  `,
})
export class HistoricoCartoes {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly atletaId = input.required<string>();

  protected readonly bloco = blocoDeData;
  protected readonly rotuloRodada = rotuloRodada;
  protected readonly rotuloCartao = rotuloCartao;
  protected readonly rotuloMinuto = rotuloMinuto;
  protected readonly cartoes = signal<CartaoResposta[] | null>(null);
  protected readonly total = signal(0);
  protected readonly contagem = computed(() => {
    const lista = this.cartoes() ?? [];
    return {
      amarelos: lista.filter((c) => c.tipo === 'AMARELO').length,
      vermelhos: lista.filter((c) => c.tipo === 'VERMELHO').length,
    };
  });

  constructor() {
    effect(() => {
      const atletaId = this.atletaId();
      untracked(() =>
        listarCartoesDoAtleta(this.http, this.raiz, { atletaId, tamanho: TAMANHO }).subscribe({
          next: (r) => {
            this.cartoes.set(r.body.itens);
            this.total.set(r.body.totalItens);
          },
          error: () => this.cartoes.set([]),
        }),
      );
    });
  }
}

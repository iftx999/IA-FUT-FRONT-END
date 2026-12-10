import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { resumirCarga } from '../../api/fn/carga/resumir-carga';
import { ResumoDeCargaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { Perfil } from '../../core/auth/perfis';
import { rotuloPosicao, siglaPosicao } from '../elenco/rotulos';
import { FadigaDoElenco, FadigaNaData } from '../fadiga/fadiga-do-elenco';
import { ROTULO_DO_NIVEL, classeDoNivel, textoDaFadiga } from '../fadiga/rotulos';
import { ImportacaoDePlanilha } from './importacao-de-planilha';
import { LancamentoDeTreino } from './lancamento-de-treino';
import { PERIODOS, Periodo, haQuantosDias, numero, periodo } from './periodo';

/** Quem lança carga e abre o detalhe do atleta (o back confere de novo). */
export const EDITORES_DE_CARGA: readonly Perfil[] = ['GESTOR', 'PREPARACAO_FISICA'];

type Coluna = 'nome' | 'cargaTotal' | 'minutosJogados' | 'jogosEmSequencia' | 'ultimoJogo';
type Painel = 'lancar' | 'importar' | null;

/**
 * Carga e minutos (rota /carga): carga de treino e jogos de cada atleta no período. Preparação
 * física e gestor lançam e importam; a comissão técnica vê o resumo. A fadiga entra na T017.
 */
@Component({
  selector: 'app-carga',
  imports: [
    RouterLink,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    Icone,
    LancamentoDeTreino,
    ImportacaoDePlanilha,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carga.html',
  styleUrl: './carga.scss',
})
export default class Carga implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly periodos = PERIODOS;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly numero = numero;
  protected readonly haQuantosDias = haQuantosDias;
  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DE_CARGA);
  private readonly fadigaDoElenco = inject(FadigaDoElenco);
  /** Fadiga de hoje (T017): selo para média e alta, com o motivo. */
  protected readonly fadiga = signal<FadigaNaData | null>(null);
  protected readonly rotuloDoNivel = ROTULO_DO_NIVEL;
  protected readonly classeDoNivel = classeDoNivel;
  protected readonly textoDaFadiga = textoDaFadiga;

  protected readonly dias = signal<Periodo>(7);
  protected readonly painel = signal<Painel>(null);
  /** Nulo enquanto carrega. */
  protected readonly resumo = signal<ResumoDeCargaResposta[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly ordem = signal<{ coluna: Coluna; decrescente: boolean }>({
    coluna: 'cargaTotal',
    decrescente: true,
  });

  protected readonly porNome = computed(() =>
    [...(this.resumo() ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  );
  protected readonly linhas = computed(() => {
    const { coluna, decrescente } = this.ordem();
    const sinal = decrescente ? -1 : 1;
    return [...(this.resumo() ?? [])].sort((a, b) => {
      if (coluna === 'nome') return sinal * a.nome.localeCompare(b.nome, 'pt-BR');
      if (coluna === 'ultimoJogo') {
        // Mais recente primeiro no decrescente; sem jogo vai sempre para o fim.
        if (a.ultimoJogo === b.ultimoJogo) return a.nome.localeCompare(b.nome, 'pt-BR');
        if (a.ultimoJogo === null) return 1;
        if (b.ultimoJogo === null) return -1;
        return sinal * a.ultimoJogo.localeCompare(b.ultimoJogo);
      }
      return sinal * (a[coluna] - b[coluna]) || a.nome.localeCompare(b.nome, 'pt-BR');
    });
  });
  protected readonly maiorCarga = computed(() =>
    Math.max(0, ...(this.resumo() ?? []).map((r) => r.cargaTotal)),
  );
  protected readonly totais = computed(() => {
    const lista = this.resumo();
    if (!lista) return null;
    return {
      carga: lista.reduce((t, r) => t + r.cargaTotal, 0),
      sessoes: lista.reduce((t, r) => t + r.sessoes, 0),
      minutosJogados: lista.reduce((t, r) => t + r.minutosJogados, 0),
      semTreino: lista.filter((r) => r.sessoes === 0).length,
    };
  });

  ngOnInit(): void {
    this.carregar();
    this.fadigaDoElenco.carregar().subscribe((f) => this.fadiga.set(f));
  }

  protected mudarPeriodo(dias: Periodo): void {
    this.dias.set(dias);
    this.carregar();
  }

  protected ordenar(coluna: Coluna): void {
    this.ordem.update((o) =>
      o.coluna === coluna
        ? { coluna, decrescente: !o.decrescente }
        : { coluna, decrescente: coluna !== 'nome' },
    );
  }

  protected ariaOrdem(coluna: Coluna): 'ascending' | 'descending' | 'none' {
    const o = this.ordem();
    if (o.coluna !== coluna) return 'none';
    return o.decrescente ? 'descending' : 'ascending';
  }

  protected abrir(painel: Painel): void {
    this.painel.update((atual) => (atual === painel ? null : painel));
  }

  protected largura(r: ResumoDeCargaResposta): number {
    const maior = this.maiorCarga();
    return maior === 0 ? 0 : (r.cargaTotal / maior) * 100;
  }

  protected carregar(): void {
    this.erro.set(false);
    const { de, ate } = periodo(this.dias());
    resumirCarga(this.http, this.raiz, { de, ate, tamanho: 100 }).subscribe({
      next: (r) => this.resumo.set(r.body.itens),
      error: () => {
        this.erro.set(true);
        this.resumo.set([]);
      },
    });
  }
}

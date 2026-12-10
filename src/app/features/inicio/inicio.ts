import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarIndisponibilidades } from '../../api/fn/departamento-medico/listar-indisponibilidades';
import { AtletaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { ElencoAtivo } from '../elenco/elenco-ativo';
import { ResumoElenco } from '../elenco/resumo-elenco';
import { SETORES, Setor, rotuloPosicao, setorDa, siglaPosicao } from '../elenco/rotulos';
import { SeloStatus } from '../elenco/selo-status';
import { rotuloPrevisao } from '../medico/rotulos';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, MatButton, Icone, ResumoElenco, SeloStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export default class Inicio implements OnInit {
  private readonly sessao = inject(Sessao);
  private readonly elencoAtivo = inject(ElencoAtivo);
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly siglaPosicao = siglaPosicao;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly atletas = signal<AtletaResposta[] | null>(null);
  protected readonly total = signal<number | null>(null);
  protected readonly erro = signal(false);
  protected readonly rotuloPrevisao = rotuloPrevisao;
  /** Previsão de retorno por atleta fora por lesão (sem dado clínico: só a data). */
  protected readonly previsoes = signal<ReadonlyMap<string, string | null>>(new Map());

  protected readonly primeiroNome = computed(
    () => this.sessao.usuario()?.nome.trim().split(/\s+/)[0] ?? '',
  );
  protected readonly hoje = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  /** Elenco agrupado por setor do campo, com a proporção para a barra. */
  protected readonly setores = computed(() => {
    const lista = this.atletas() ?? [];
    const maior = Math.max(1, ...SETORES.map((s) => this.doSetor(lista, s.valor).length));
    return SETORES.map((s) => {
      const atletas = this.doSetor(lista, s.valor);
      return { ...s, atletas, proporcao: atletas.length / maior };
    });
  });

  /** Atletas ativos que não estão aptos. */
  protected readonly emAtencao = computed(() =>
    (this.atletas() ?? []).filter((a) => a.status !== 'APTO'),
  );

  ngOnInit(): void {
    this.elencoAtivo.carregar().subscribe({
      next: (p) => {
        this.atletas.set(p.itens);
        this.total.set(p.totalItens);
      },
      error: () => this.erro.set(true),
    });
    listarIndisponibilidades(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) =>
        this.previsoes.set(new Map(r.body.itens.map((i) => [i.atleta.id, i.previsaoRetorno]))),
    });
  }

  private doSetor(lista: readonly AtletaResposta[], setor: Setor): AtletaResposta[] {
    return lista.filter((a) => setorDa(a.posicao) === setor);
  }
}

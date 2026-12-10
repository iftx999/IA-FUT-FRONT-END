import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatAnchor } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterClassificacao } from '../../api/fn/classificacao/obter-classificacao';
import { obterDesempenhoDoTime } from '../../api/fn/classificacao/obter-desempenho-do-time';
import {
  ClassificacaoResposta,
  DesempenhoDoTimeResposta,
  LinhaDaClassificacaoResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { dataPorExtenso } from '../calendario/datas';
import { EscudoTime } from '../calendario/escudo-time';
import { rotuloRodada, rotuloSituacao } from '../calendario/rotulos';
import { LETRA_DO_RESULTADO, ROTULO_DO_RESULTADO } from './rotulos';

/**
 * Ficha do time numa competição: posição e números na tabela e os jogos dele. É o lugar da futura
 * tela do confronto (análise do adversário, fase 3).
 */
@Component({
  selector: 'app-ficha-do-time',
  imports: [RouterLink, Icone, EscudoTime, MatAnchor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ficha-do-time.html',
  styleUrl: './ficha-do-time.scss',
})
export default class FichaDoTime implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly rota = inject(ActivatedRoute);

  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly rotuloRodada = rotuloRodada;
  protected readonly rotuloSituacao = rotuloSituacao;
  protected readonly letra = LETRA_DO_RESULTADO;
  protected readonly rotuloResultado = ROTULO_DO_RESULTADO;

  protected readonly competicaoId = signal<string | null>(null);
  protected readonly desempenho = signal<DesempenhoDoTimeResposta | null>(null);
  protected readonly tabela = signal<ClassificacaoResposta | null>(null);
  protected readonly erro = signal(false);

  protected readonly linha = computed<LinhaDaClassificacaoResposta | null>(
    () => this.tabela()?.linhas.find((l) => l.time.id === this.desempenho()?.time.id) ?? null,
  );
  protected readonly ehDoClube = computed(
    () => !!this.tabela() && this.tabela()?.timeDoClubeId === this.desempenho()?.time.id,
  );
  protected readonly ehProximo = computed(
    () => !!this.tabela() && this.tabela()?.proximoAdversarioId === this.desempenho()?.time.id,
  );

  ngOnInit(): void {
    const timeId = this.rota.snapshot.paramMap.get('id') ?? '';
    const competicaoId = this.rota.snapshot.queryParamMap.get('competicao') ?? '';
    this.competicaoId.set(competicaoId);
    obterDesempenhoDoTime(this.http, this.raiz, { competicaoId, timeId }).subscribe({
      next: (r) => this.desempenho.set(r.body),
      error: () => this.erro.set(true),
    });
    // Mata-mata não tem tabela: o erro só deixa a ficha sem a linha de números.
    obterClassificacao(this.http, this.raiz, { competicaoId }).subscribe({
      next: (r) => this.tabela.set(r.body),
      error: () => this.tabela.set(null),
    });
  }
}

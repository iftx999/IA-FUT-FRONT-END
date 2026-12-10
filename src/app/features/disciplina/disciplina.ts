import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarCompeticoes } from '../../api/fn/calendario/listar-competicoes';
import { resumoDisciplinar } from '../../api/fn/disciplina/resumo-disciplinar';
import { CompeticaoResposta, SituacaoDisciplinarResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { rotuloPosicao, siglaPosicao } from '../elenco/rotulos';
import { Cartao } from './cartao';
import { ESTADOS, LIMITE_PARA_MARCADORES, marcadoresDeAcumulo, rotuloJogos } from './rotulos';

/** Valor do filtro que pede as competições em disputa (sem competicaoId na API). */
const EM_DISPUTA = '';

/**
 * Disciplina (rota /disciplina): pendurados, suspensos e cartões por atleta. Leitura para todos os
 * perfis; o lançamento de cartões fica no detalhe da partida.
 */
@Component({
  selector: 'app-disciplina',
  imports: [RouterLink, MatFormField, MatLabel, MatSelect, MatOption, Icone, Cartao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './disciplina.html',
  styleUrl: './disciplina.scss',
})
export default class Disciplina implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly estados = ESTADOS;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly rotuloJogos = rotuloJogos;
  protected readonly marcadores = marcadoresDeAcumulo;
  protected readonly limiteParaMarcadores = LIMITE_PARA_MARCADORES;
  protected readonly emDisputa = EM_DISPUTA;

  protected readonly competicoes = signal<CompeticaoResposta[]>([]);
  protected readonly filtro = signal<string>(EM_DISPUTA);
  /** Nulo enquanto carrega. */
  protected readonly situacoes = signal<SituacaoDisciplinarResposta[] | null>(null);
  protected readonly erro = signal(false);

  protected readonly suspensos = computed(() =>
    (this.situacoes() ?? []).filter((s) => s.estado === 'SUSPENSO'),
  );
  protected readonly pendurados = computed(() =>
    (this.situacoes() ?? []).filter((s) => s.estado === 'PENDURADO'),
  );
  protected readonly totais = computed(() => {
    const lista = this.situacoes();
    if (!lista) return null;
    return {
      amarelos: lista.reduce((t, s) => t + s.amarelos, 0),
      vermelhos: lista.reduce((t, s) => t + s.vermelhos, 0),
    };
  });
  /** Com uma competição só, o nome dela não se repete em cada linha. */
  protected readonly variasCompeticoes = computed(
    () => new Set((this.situacoes() ?? []).map((s) => s.competicaoId)).size > 1,
  );

  ngOnInit(): void {
    listarCompeticoes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => this.competicoes.set(r.body.itens),
    });
    this.carregar();
  }

  protected filtrar(competicaoId: string): void {
    this.filtro.set(competicaoId);
    this.carregar();
  }

  private carregar(): void {
    this.situacoes.set(null);
    this.erro.set(false);
    const competicaoId = this.filtro() || undefined;
    resumoDisciplinar(this.http, this.raiz, { competicaoId, tamanho: 100 }).subscribe({
      next: (r) => this.situacoes.set(r.body.itens),
      error: () => {
        this.erro.set(true);
        this.situacoes.set([]);
      },
    });
  }
}

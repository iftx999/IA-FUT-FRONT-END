import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { ignorarNomeDaFonte } from '../../api/fn/importacao/ignorar-nome-da-fonte';
import { ligarNomeDaFonte } from '../../api/fn/importacao/ligar-nome-da-fonte';
import { listarImportacoes } from '../../api/fn/importacao/listar-importacoes';
import { listarNomesEmRevisao } from '../../api/fn/importacao/listar-nomes-em-revisao';
import { listarOpcoesDeLigacao } from '../../api/fn/importacao/listar-opcoes-de-ligacao';
import {
  ImportacaoDeColetaResposta,
  NomeEmRevisaoResposta,
  OpcaoDeLigacaoResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { quando } from '../notificacoes/rotulos';
import { ROTULO_SITUACAO, ROTULO_TIPO, resumo } from './rotulos';

const TAMANHO = 50;

/**
 * Fila de revisão (T013): nomes que a fonte usa e o sistema não ligou sozinho. Ligar ou ignorar
 * reimporta as coletas que esperavam por isso.
 */
@Component({
  selector: 'app-revisao-de-nomes',
  imports: [MatButton, ReactiveFormsModule, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revisao-de-nomes.html',
  styleUrl: './revisao-de-nomes.scss',
})
export default class RevisaoDeNomes implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly pendentes = signal<NomeEmRevisaoResposta[] | null>(null);
  protected readonly total = signal(0);
  protected readonly importacoes = signal<ImportacaoDeColetaResposta[]>([]);
  protected readonly erro = signal(false);
  protected readonly ocupado = signal<string | null>(null);
  protected readonly falha = signal<string | null>(null);
  protected readonly buscando = signal<NomeEmRevisaoResposta | null>(null);
  protected readonly opcoes = signal<OpcaoDeLigacaoResposta[]>([]);
  protected readonly busca = new FormControl('', { nonNullable: true });
  protected readonly rotuloTipo = ROTULO_TIPO;
  protected readonly rotuloSituacao = ROTULO_SITUACAO;
  protected readonly resumo = resumo;
  protected readonly quando = quando;

  constructor() {
    this.busca.valueChanges
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((b) => {
          const item = this.buscando();
          return listarOpcoesDeLigacao(this.http, this.raiz, {
            tipo: item?.tipo ?? 'TIME',
            busca: b.trim(),
          });
        }),
      )
      .subscribe((r) => this.opcoes.set(r.body));
  }

  ngOnInit(): void {
    this.carregar();
  }

  protected procurarOutro(item: NomeEmRevisaoResposta): void {
    if (this.buscando()?.id === item.id) {
      this.buscando.set(null);
      return;
    }
    this.buscando.set(item);
    this.opcoes.set([]);
    const inicial = (item.nomeNaFonte ?? '').split(/\s+/)[0] ?? '';
    this.busca.setValue(inicial);
  }

  protected ligar(item: NomeEmRevisaoResposta, opcao: OpcaoDeLigacaoResposta): void {
    this.decidir(
      item,
      ligarNomeDaFonte(this.http, this.raiz, { id: item.id, body: { entidadeId: opcao.id } }),
    );
  }

  protected ignorar(item: NomeEmRevisaoResposta): void {
    this.decidir(item, ignorarNomeDaFonte(this.http, this.raiz, { id: item.id }));
  }

  private decidir(
    item: NomeEmRevisaoResposta,
    chamada: ReturnType<typeof ignorarNomeDaFonte>,
  ): void {
    this.ocupado.set(item.id);
    this.falha.set(null);
    chamada.subscribe({
      next: (r) => {
        this.ocupado.set(null);
        this.buscando.set(null);
        this.pendentes.update((l) => (l ?? []).filter((p) => p.id !== item.id));
        this.total.set(r.body.pendentesRestantes);
        this.carregarImportacoes();
      },
      error: () => {
        this.ocupado.set(null);
        this.falha.set(`Não foi possível resolver "${item.nomeNaFonte ?? item.idExterno}".`);
      },
    });
  }

  private carregar(): void {
    this.erro.set(false);
    listarNomesEmRevisao(this.http, this.raiz, { pagina: 0, tamanho: TAMANHO }).subscribe({
      next: (r) => {
        this.pendentes.set(r.body.itens);
        this.total.set(r.body.totalItens);
      },
      error: () => this.erro.set(true),
    });
    this.carregarImportacoes();
  }

  private carregarImportacoes(): void {
    listarImportacoes(this.http, this.raiz, { pagina: 0, tamanho: 10 }).subscribe({
      next: (r) => this.importacoes.set(r.body.itens),
      error: () => this.importacoes.set([]),
    });
  }
}

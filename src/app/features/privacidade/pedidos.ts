import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarPedidosDoTitular } from '../../api/fn/privacidade/listar-pedidos-do-titular';
import { PaginaRespostaPedidoDoTitularResposta, PedidoDoTitularResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { dataEHoraLocal } from '../calendario/datas';
import { dataBr } from '../elenco/rotulos';
import { ConcluirPedido } from './concluir-pedido';
import { RegistrarPedido } from './registrar-pedido';
import { ROTULO_PEDIDO, rotuloPrazo } from './rotulos';

const TAMANHO_PAGINA = 20;

/**
 * Pedidos dos atletas sobre os próprios dados (rota /dados-pessoais, T040). O GESTOR registra e conclui;
 * o MEDICO só vê, para entregar a parte clínica.
 */
@Component({
  selector: 'app-pedidos-do-titular',
  imports: [
    RouterLink,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatPaginator,
    Icone,
    RegistrarPedido,
    ConcluirPedido,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.scss',
})
export default class PedidosDoTitular implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  /** ?atleta=: abre o registro já com o atleta escolhido. */
  readonly atleta = input<string>();
  protected readonly gestor = inject(Sessao).temPerfil(['GESTOR']);

  protected readonly rotulo = ROTULO_PEDIDO;
  protected readonly dataBr = dataBr;
  protected readonly rotuloPrazo = rotuloPrazo;
  protected readonly abertos = signal(true);
  protected readonly pagina = signal<PaginaRespostaPedidoDoTitularResposta | null>(null);
  protected readonly erro = signal(false);
  protected readonly registrando = signal(false);
  protected readonly concluindo = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  ngOnInit(): void {
    this.registrando.set(this.gestor && !!this.atleta());
    this.carregar(0);
  }

  protected mudarVisao(abertos: boolean): void {
    this.abertos.set(abertos);
    this.concluindo.set(null);
    this.pagina.set(null);
    this.carregar(0);
  }

  protected mudarPagina(evento: PageEvent): void {
    this.concluindo.set(null);
    this.carregar(evento.pageIndex);
  }

  protected abrirRegistro(): void {
    this.aviso.set(null);
    this.registrando.set(true);
  }

  protected alternarConclusao(id: string): void {
    this.aviso.set(null);
    this.concluindo.update((atual) => (atual === id ? null : id));
  }

  protected aoRegistrar(p: PedidoDoTitularResposta): void {
    this.registrando.set(false);
    this.aviso.set(`Pedido de ${p.atletaNome} registrado. Responda até ${dataBr(p.prazo)}.`);
    this.mudarVisao(true);
  }

  protected aoConcluir(p: PedidoDoTitularResposta): void {
    this.aviso.set(`Pedido de ${p.atletaNome} concluído.`);
    this.mudarVisao(true);
  }

  protected diaDe(instante: string): string {
    return dataBr(dataEHoraLocal(instante).data);
  }

  private carregar(numero: number): void {
    const abertos = this.abertos();
    listarPedidosDoTitular(this.http, this.raiz, {
      abertos,
      pagina: numero,
      tamanho: TAMANHO_PAGINA,
    }).subscribe({
      next: (r) => {
        // Resposta da aba que a pessoa já deixou não conta.
        if (abertos !== this.abertos()) return;
        this.erro.set(false);
        this.pagina.set(r.body);
      },
      error: () => this.erro.set(true),
    });
  }
}

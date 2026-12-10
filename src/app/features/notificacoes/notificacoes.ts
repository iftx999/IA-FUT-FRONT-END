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
import { Router, RouterLink } from '@angular/router';
import { NotificacaoResposta } from '../../api/models';
import { Sessao } from '../../core/auth/sessao';
import { Icone } from '../../compartilhado/icone';
import { NotificacoesDoUsuario } from './notificacoes-do-usuario';
import { ROTULO_PRIORIDADE, agruparPorDia, destino, quando } from './rotulos';

const TAMANHO = 50;

/** Todas as notificações do usuário, agrupadas por dia, com confirmação de leitura. */
@Component({
  selector: 'app-notificacoes',
  imports: [MatButton, MatButtonToggleGroup, MatButtonToggle, RouterLink, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notificacoes.html',
  styleUrl: './notificacoes.scss',
})
export default class Notificacoes implements OnInit {
  protected readonly servico = inject(NotificacoesDoUsuario);
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);

  protected readonly visao = signal<'TODAS' | 'NAO_LIDAS'>('TODAS');
  protected readonly lista = signal<NotificacaoResposta[] | null>(null);
  protected readonly total = signal(0);
  protected readonly erro = signal(false);
  protected readonly grupos = computed(() => agruparPorDia(this.lista() ?? []));
  protected readonly rotuloPrioridade = ROTULO_PRIORIDADE;
  protected readonly quando = quando;

  ngOnInit(): void {
    this.carregar();
  }

  protected mudarVisao(v: 'TODAS' | 'NAO_LIDAS'): void {
    this.visao.set(v);
    this.carregar();
  }

  protected carregarMais(): void {
    const atual = this.lista() ?? [];
    this.servico
      .listar(this.visao() === 'NAO_LIDAS', Math.floor(atual.length / TAMANHO), TAMANHO)
      .subscribe((p) => {
        this.lista.set([...atual, ...p.itens.filter((n) => !atual.some((a) => a.id === n.id))]);
      });
  }

  protected ler(n: NotificacaoResposta): void {
    if (n.lidaEm) return;
    this.servico.ler(n.id).subscribe((lida) => this.substituir(lida));
  }

  protected abrir(n: NotificacaoResposta): void {
    const ir = () => void this.router.navigateByUrl(destino(n, this.sessao.perfil()));
    if (n.lidaEm) {
      ir();
      return;
    }
    this.servico.ler(n.id).subscribe({ next: ir, error: ir });
  }

  protected lerTodas(): void {
    this.servico.lerTodas().subscribe(() => this.carregar());
  }

  private substituir(n: NotificacaoResposta): void {
    if (this.visao() === 'NAO_LIDAS') {
      this.lista.update((l) => (l ?? []).filter((x) => x.id !== n.id));
      this.total.update((t) => t - 1);
    } else {
      this.lista.update((l) => (l ?? []).map((x) => (x.id === n.id ? n : x)));
    }
  }

  private carregar(): void {
    this.lista.set(null);
    this.erro.set(false);
    this.servico.atualizar().subscribe();
    this.servico.listar(this.visao() === 'NAO_LIDAS', 0, TAMANHO).subscribe({
      next: (p) => {
        this.lista.set(p.itens);
        this.total.set(p.totalItens);
      },
      error: () => this.erro.set(true),
    });
  }
}

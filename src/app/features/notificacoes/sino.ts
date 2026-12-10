import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatBadge } from '@angular/material/badge';
import { MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { NotificacaoResposta } from '../../api/models';
import { Sessao } from '../../core/auth/sessao';
import { Icone } from '../../compartilhado/icone';
import { NotificacoesDoUsuario } from './notificacoes-do-usuario';
import { destino, quando } from './rotulos';

/**
 * Sino com o número de não lidas. Abre as últimas notificações; tocar numa registra a leitura e
 * leva ao atleta. O contador vem de {@link NotificacoesDoUsuario}, atualizado pela estrutura.
 */
@Component({
  selector: 'app-sino',
  imports: [MatIconButton, MatBadge, MatMenu, MatMenuTrigger, MatTooltip, RouterLink, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sino.html',
  styleUrl: './sino.scss',
})
export class Sino {
  protected readonly notificacoes = inject(NotificacoesDoUsuario);
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);

  /** Fundo escuro (menu lateral) ou claro (barra do celular). */
  readonly tom = input<'escuro' | 'claro'>('escuro');

  protected readonly recentes = signal<NotificacaoResposta[] | null>(null);
  protected readonly quando = quando;

  protected abrir(): void {
    this.recentes.set(null);
    this.notificacoes.listar(false, 0, 8).subscribe({
      next: (p) => this.recentes.set(p.itens),
      error: () => this.recentes.set([]),
    });
  }

  protected abrirNotificacao(n: NotificacaoResposta): void {
    const ir = () => void this.router.navigateByUrl(destino(n, this.sessao.perfil()));
    if (n.lidaEm) {
      ir();
      return;
    }
    this.notificacoes.ler(n.id).subscribe({ next: ir, error: ir });
  }

  protected lerTodas(): void {
    this.notificacoes
      .lerTodas()
      .subscribe(() =>
        this.recentes.update((lista) =>
          (lista ?? []).map((n) => (n.lidaEm ? n : { ...n, lidaEm: new Date().toISOString() })),
        ),
      );
  }
}

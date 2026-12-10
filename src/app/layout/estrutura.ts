import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { Icone } from '../compartilhado/icone';
import { ApiConfiguration } from '../api/api-configuration';
import { obterClube } from '../api/fn/clube/obter-clube';
import { ClubeResposta } from '../api/models';
import { MENU } from '../core/auth/navegacao';
import { ROTULO_PERFIL, iniciais } from '../core/auth/perfis';
import { Sessao } from '../core/auth/sessao';
import { DesenhoCampo } from './desenho-campo';
import { TemaDoClube } from '../core/tema/tema-do-clube';
import { ModoDeCor, ROTULO_DO_MODO } from '../core/tema/modo-de-cor';
import { NomeDoIcone } from '../compartilhado/icone';
import { Sino } from '../features/notificacoes/sino';
import { NotificacoesDoUsuario } from '../features/notificacoes/notificacoes-do-usuario';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, timer } from 'rxjs';

/** De quanto em quanto tempo o sino confere se chegou alerta novo. */
export const INTERVALO_DO_SINO_MS = 60_000;

/**
 * Estrutura da área logada: menu lateral (gaveta no celular) com o clube, a navegação filtrada pelo
 * perfil e o usuário. O escudo e as cores do clube entram na T004; por ora o escudo mostra a sigla.
 */
@Component({
  selector: 'app-estrutura',
  imports: [RouterLink, RouterLinkActive, MatIconButton, MatTooltip, Icone, DesenhoCampo, Sino],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estrutura.html',
  styleUrl: './estrutura.scss',
})
export class Estrutura implements OnInit {
  protected readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly notificacoes = inject(NotificacoesDoUsuario);
  protected readonly tema = inject(TemaDoClube);
  protected readonly modo = inject(ModoDeCor);
  protected readonly rotuloModo = ROTULO_DO_MODO;
  protected readonly iconeModo = computed<NomeDoIcone>(() =>
    this.modo.modo() === 'sistema' ? 'modo-sistema' : this.modo.modo() === 'escuro' ? 'lua' : 'sol',
  );
  private readonly destruir = inject(DestroyRef);

  protected readonly clube = signal<ClubeResposta | null>(null);
  protected readonly menuAberto = signal(false);
  protected readonly menu = computed(() =>
    MENU.filter((item) => this.sessao.temPerfil(item.perfis)),
  );
  protected readonly rotuloPerfil = ROTULO_PERFIL;
  protected readonly iniciais = iniciais;

  ngOnInit(): void {
    // Sem usuário a estrutura sai da tela (sair ou sessão expirada): volta a identidade padrão.
    this.destruir.onDestroy(() => this.tema.limpar());
    obterClube(this.http, this.raiz).subscribe({
      next: (r) => {
        this.clube.set(r.body);
        this.tema.aplicar(r.body);
      },
    });
    timer(0, INTERVALO_DO_SINO_MS)
      .pipe(
        switchMap(() => this.notificacoes.atualizar().pipe(catchError(() => of(0)))),
        takeUntilDestroyed(this.destruir),
      )
      .subscribe();
  }

  protected alternarMenu(): void {
    this.menuAberto.update((aberto) => !aberto);
  }

  protected fecharMenu(): void {
    this.menuAberto.set(false);
  }

  protected sair(): void {
    this.sessao.sair().subscribe(() => void this.router.navigate(['/login']));
  }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Sessao } from './core/auth/sessao';
import { ModoDeCor } from './core/tema/modo-de-cor';
import { Estrutura } from './layout/estrutura';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Estrutura],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sessao.usuario() && !sessao.deveAtivarDuasEtapas()) {
      <app-estrutura><router-outlet /></app-estrutura>
    } @else {
      <router-outlet />
    }
  `,
})
export class App {
  protected readonly sessao = inject(Sessao);
  /** Liga o modo claro ou escuro desde a tela de login. */
  protected readonly modo = inject(ModoDeCor);
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { rotaInicial } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { Entrada } from '../../layout/entrada';
import { DuasEtapas } from '../minha-conta/duas-etapas';

/** Para quem tem um perfil que exige a verificação e ainda não a ativou: nada mais responde até lá (T041). */
@Component({
  selector: 'app-ativar-duas-etapas',
  imports: [Entrada, DuasEtapas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-entrada
      titulo="Proteja o seu acesso"
      apoio="O seu perfil precisa da verificação em duas etapas."
    >
      <app-duas-etapas (concluida)="continuar()" />
      <button type="button" class="link" (click)="sair()">Sair</button>
    </app-entrada>
  `,
  styles: `
    .link {
      margin-top: 1rem;
      padding: 0.5rem 0;
      font: inherit;
      font-weight: 600;
      color: var(--gf-destaque);
      cursor: pointer;
      background: none;
      border: 0;
    }
  `,
})
export default class AtivarDuasEtapas {
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);

  protected continuar(): void {
    this.sessao.liberar();
    void this.router.navigateByUrl(rotaInicial(this.sessao.perfil()));
  }

  protected sair(): void {
    this.sessao.sair().subscribe(() => void this.router.navigateByUrl('/login'));
  }
}

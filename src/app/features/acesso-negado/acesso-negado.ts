import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { Icone } from '../../compartilhado/icone';

@Component({
  selector: 'app-acesso-negado',
  imports: [RouterLink, MatButton, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="painel aviso">
      <span class="selo-icone"><app-icone nome="cadeado" /></span>
      <h1>Acesso negado</h1>
      <p>Seu perfil não tem acesso a esta página. Se precisar dela, fale com o gestor do clube.</p>
      <a mat-flat-button routerLink="/">
        <app-icone nome="voltar" />
        Voltar ao início
      </a>
    </section>
  `,
  styles: `
    .aviso {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      max-width: 30rem;
      margin: 4rem auto;
      padding: 2.5rem 2rem;
      text-align: center;
    }
    .selo-icone {
      display: grid;
      place-items: center;
      width: 3.5rem;
      height: 3.5rem;
      font-size: 1.375rem;
      color: var(--status-critico);
      background: var(--status-critico-fundo);
      border-radius: 50%;
    }
    p {
      margin: 0 0 0.75rem;
      color: var(--gf-tinta-suave);
    }
  `,
})
export default class AcessoNegado {}

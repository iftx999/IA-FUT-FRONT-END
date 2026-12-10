import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DesenhoCampo } from './desenho-campo';

/** Moldura das telas sem sessão: entrar, pedir senha nova e definir a senha. */
@Component({
  selector: 'app-entrada',
  imports: [DesenhoCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="entrada">
      <section class="vitrine" aria-hidden="true">
        <app-desenho-campo class="campo" />
        <div class="vitrine-texto">
          <span class="marca">Gestão de Futebol</span>
          <p class="frase">Elenco, cartões, lesões e o próximo adversário. Tudo no mesmo lugar.</p>
        </div>
      </section>

      <section class="lado-formulario" aria-labelledby="titulo-entrada">
        <div class="cartao">
          <span class="marca-celular">Gestão de Futebol</span>
          <h1 id="titulo-entrada">{{ titulo() }}</h1>
          <p class="apoio">{{ apoio() }}</p>
          <ng-content />
        </div>
      </section>
    </div>
  `,
  styleUrl: './entrada.scss',
})
export class Entrada {
  readonly titulo = input.required<string>();
  readonly apoio = input('');
}

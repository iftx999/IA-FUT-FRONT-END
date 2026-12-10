import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icone } from '../../compartilhado/icone';
import { Origem, resumoDasOrigens } from './rotulos';

/** Rodapé de uma métrica do dossiê: de onde ela saiu ou por que não há dado. */
@Component({
  selector: 'app-origem-da-metrica',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (semDado(); as motivo) {
      <p class="sem-dado">
        <app-icone nome="alerta" /><span><strong>Sem dado.</strong> {{ motivo }}</span>
      </p>
    } @else if (resumo()) {
      <p class="origem">
        <app-icone nome="verificado" /><span>Calculado de {{ resumo() }}</span>
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      display: flex;
      gap: 0.5rem;
      align-items: flex-start;
      margin: 0;
      font-size: 0.8125rem;
      line-height: 1.35;
      color: var(--gf-tinta-suave);
    }
    app-icone {
      width: 1rem;
      height: 1rem;
      margin-top: 0.05rem;
    }
    .sem-dado app-icone {
      color: var(--status-neutro);
    }
    .origem app-icone {
      color: var(--gf-destaque);
    }
  `,
})
export class OrigemDaMetrica {
  readonly origens = input.required<readonly Origem[]>();
  readonly semDado = input<string | null | undefined>(null);
  protected readonly resumo = computed(() => resumoDasOrigens(this.origens()));
}

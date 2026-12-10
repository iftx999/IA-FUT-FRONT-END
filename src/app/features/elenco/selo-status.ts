import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusAtleta, status } from './rotulos';

/** Selo do status do atleta. Apresentação pura: só o status, nunca detalhe clínico. */
@Component({
  selector: 'app-selo-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="selo {{ info().grupo }}">{{ info().rotulo }}</span>`,
  styles: `
    .selo {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.1875rem 0.625rem;
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
      border-radius: 999px;
    }
    .selo::before {
      content: '';
      width: 0.4375rem;
      height: 0.4375rem;
      background: currentColor;
      border-radius: 50%;
    }
    .bom {
      color: var(--status-bom);
      background: var(--status-bom-fundo);
    }
    .atencao {
      color: var(--status-atencao);
      background: var(--status-atencao-fundo);
    }
    .critico {
      color: var(--status-critico);
      background: var(--status-critico-fundo);
    }
  `,
})
export class SeloStatus {
  readonly status = input.required<StatusAtleta>();
  protected readonly info = computed(() => status(this.status()));
}

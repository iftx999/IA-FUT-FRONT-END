import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { calcularTema, ehCorValida, variaveisDoTema } from '../../core/tema/cores';
import { ModoDeCor } from '../../core/tema/modo-de-cor';

/**
 * Pré-visualização do tema antes de salvar: um pedaço do app (menu, botões, link e cores de status)
 * com as variáveis calculadas só dentro deste bloco. As cores de status não mudam.
 */
@Component({
  selector: 'app-previa-do-tema',
  imports: [MatButtonToggleGroup, MatButtonToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cabeca">
      <span>Pré-visualização</span>
      <mat-button-toggle-group
        class="segmentado"
        [value]="escuro() ? 'escuro' : 'claro'"
        (change)="escuro.set($event.value === 'escuro')"
        aria-label="Modo da pré-visualização"
      >
        <mat-button-toggle value="claro">Claro</mat-button-toggle>
        <mat-button-toggle value="escuro">Escuro</mat-button-toggle>
      </mat-button-toggle-group>
    </div>
    <div
      class="amostra"
      [class.tema-escuro]="escuro()"
      [class.tema-claro]="!escuro()"
      [style]="estilo()"
      data-testid="previa"
    >
      <aside class="menu">
        @if (escudo(); as url) {
          <img class="escudo" [src]="url" alt="" />
        } @else {
          <span class="escudo sigla">{{ sigla() }}</span>
        }
        <span class="item ativo">Início</span>
        <span class="item">Elenco</span>
        <span class="item">Calendário</span>
      </aside>
      <div class="conteudo">
        <strong class="titulo">{{ nome() }}</strong>
        <a class="link" href="javascript:void(0)" tabindex="-1">Ver elenco</a>
        <div class="botoes">
          <span class="botao cheio">Salvar</span>
          <span class="botao contorno">Cancelar</span>
        </div>
        <div class="status" aria-label="Cores de status (fixas)">
          <span class="chip bom">Apto</span>
          <span class="chip atencao">Pendurado</span>
          <span class="chip critico">Suspenso</span>
          <span class="cartao"></span>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .cabeca {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      font-weight: 600;
    }

    .amostra {
      display: grid;
      grid-template-columns: 7.5rem 1fr;
      min-height: 13rem;
      overflow: hidden;
      color: var(--gf-tinta);
      background: var(--gf-fundo);
      border: 1px solid var(--gf-borda);
      border-radius: var(--gf-raio);
    }

    .menu {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.75rem 0.5rem;
      color: rgb(255 255 255 / 85%);
      background: linear-gradient(180deg, var(--gf-gramado-claro), var(--gf-gramado));
    }

    .escudo {
      align-self: center;
      width: 2.5rem;
      height: 2.75rem;
      margin-bottom: 0.5rem;
      object-fit: contain;
    }

    .sigla {
      display: grid;
      place-items: center;
      font-family: var(--gf-fonte-titulo);
      font-weight: 700;
      color: var(--gf-texto-sobre-acento);
      background: var(--gf-destaque-claro);
      clip-path: polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%);
    }

    .item {
      padding: 0.3rem 0.5rem;
      font-size: 0.8125rem;
      border-radius: 0.5rem;
    }

    .item.ativo {
      font-weight: 600;
      color: var(--gf-tinta);
      background: var(--gf-superficie);
      box-shadow: inset 3px 0 0 var(--gf-destaque);
    }

    .conteudo {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      padding: 1rem;
    }

    .titulo {
      font-family: var(--gf-fonte-titulo);
      font-size: 1.25rem;
    }

    .link {
      font-weight: 600;
      color: var(--gf-destaque);
    }

    .botoes,
    .status {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }

    .botao {
      padding: 0.45rem 0.9rem;
      font-size: 0.8125rem;
      font-weight: 600;
      border-radius: 0.625rem;
    }

    .cheio {
      color: var(--mat-sys-on-primary);
      background: var(--mat-sys-primary);
    }

    .contorno {
      color: var(--mat-sys-primary);
      border: 1px solid var(--gf-borda);
    }

    .chip {
      padding: 0.15rem 0.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 999px;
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

    .cartao {
      width: 0.75rem;
      height: 1rem;
      background: var(--cartao-amarelo);
      border-radius: 2px;
    }
  `,
})
export class PreviaDoTema {
  readonly primaria = input<string | null>(null);
  readonly secundaria = input<string | null>(null);
  readonly nome = input('');
  readonly sigla = input('');
  readonly escudo = input<string | null>(null);

  /** Começa no modo em uso no app; o gestor confere o outro sem trocar o app inteiro. */
  protected readonly escuro = signal(inject(ModoDeCor).escuro());

  /** Variáveis do tema só neste bloco; sem primária válida, vale a identidade padrão. */
  protected readonly estilo = computed(() => {
    const p = this.primaria();
    if (!p || !ehCorValida(p)) return '';
    const s = this.secundaria();
    return Object.entries(variaveisDoTema(calcularTema(p, s && ehCorValida(s) ? s : null)))
      .map(([nome, valor]) => `${nome}: ${valor}`)
      .join('; ');
  });
}

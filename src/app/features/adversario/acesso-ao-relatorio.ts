import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiConfiguration } from '../../api/api-configuration';
import { alterarAcessoAoRelatorio } from '../../api/fn/adversario/alterar-acesso-ao-relatorio';
import { obterAcessoAoRelatorio } from '../../api/fn/adversario/obter-acesso-ao-relatorio';
import { AcessoAoRelatorioResposta } from '../../api/models';
import { Perfil, ROTULO_PERFIL } from '../../core/auth/perfis';

/**
 * Painel do gestor (T028): quais perfis, além de gestor, comissão técnica e analista, leem o relatório do
 * adversário. Fica na página do clube.
 */
@Component({
  selector: 'app-acesso-ao-relatorio',
  imports: [MatButton, MatCheckbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="painel" aria-labelledby="titulo-acesso-relatorio">
      <div class="painel-titulo">
        <h2 id="titulo-acesso-relatorio">Relatório do adversário</h2>
      </div>
      <div class="painel-corpo">
        @if (acesso(); as a) {
          <p class="explicacao">
            {{ nomes(a.sempre) }} leem sempre. Libere outros perfis se quiser que eles também vejam
            o relatório; eles só leem, não geram versões.
          </p>
          <div class="opcoes" role="group" aria-label="Perfis liberados">
            @for (p of a.liberaveis; track p) {
              <mat-checkbox [checked]="marcados().has(p)" (change)="alternar(p, $event.checked)">
                {{ rotulo[p] }}
              </mat-checkbox>
            }
          </div>
          <div class="acoes">
            <button
              mat-flat-button
              type="button"
              (click)="salvar()"
              [disabled]="salvando() || !mudou()"
            >
              {{ salvando() ? 'Salvando…' : 'Salvar acesso' }}
            </button>
          </div>
        } @else if (falhou()) {
          <p class="explicacao">Não foi possível carregar a regra de acesso.</p>
        }
      </div>
    </section>
  `,
  styles: `
    .explicacao {
      margin: 0 0 0.75rem;
      color: var(--gf-tinta-suave);
    }
    .opcoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1.5rem;
    }
    .acoes {
      display: flex;
      justify-content: flex-end;
      margin-top: 0.75rem;
    }
  `,
})
export class AcessoAoRelatorio implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);

  protected readonly rotulo = ROTULO_PERFIL;
  protected readonly acesso = signal<AcessoAoRelatorioResposta | null>(null);
  protected readonly marcados = signal<ReadonlySet<Perfil>>(new Set());
  protected readonly salvando = signal(false);
  protected readonly falhou = signal(false);

  ngOnInit(): void {
    obterAcessoAoRelatorio(this.http, this.raiz).subscribe({
      next: (r) => this.mostrar(r.body),
      error: () => this.falhou.set(true),
    });
  }

  protected nomes(perfis: readonly Perfil[]): string {
    const r = perfis.map((p) => ROTULO_PERFIL[p]);
    return r.length > 1 ? `${r.slice(0, -1).join(', ')} e ${r[r.length - 1]}` : (r[0] ?? '');
  }

  protected alternar(perfil: Perfil, ligado: boolean): void {
    const novo = new Set(this.marcados());
    if (ligado) novo.add(perfil);
    else novo.delete(perfil);
    this.marcados.set(novo);
  }

  protected mudou(): boolean {
    const salvos = new Set(this.acesso()?.perfisLiberados ?? []);
    const agora = this.marcados();
    return salvos.size !== agora.size || [...agora].some((p) => !salvos.has(p));
  }

  protected salvar(): void {
    this.salvando.set(true);
    alterarAcessoAoRelatorio(this.http, this.raiz, {
      body: { perfisLiberados: [...this.marcados()] },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.mostrar(r.body);
        this.avisos.open('Acesso ao relatório atualizado.', 'Fechar', { duration: 4000 });
      },
      error: () => {
        this.salvando.set(false);
        this.avisos.open('Não foi possível salvar o acesso.', 'Fechar', { duration: 5000 });
      },
    });
  }

  private mostrar(a: AcessoAoRelatorioResposta): void {
    this.acesso.set(a);
    this.marcados.set(new Set(a.perfisLiberados));
  }
}

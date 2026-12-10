import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarAcessosDadoMedico } from '../../api/fn/departamento-medico/listar-acessos-dado-medico';
import { AcessoDadoMedicoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { FUSO } from '../calendario/datas';

const TAMANHO = 50;
const FORMATO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Trilha de leituras do detalhe clínico (rota /departamento-medico/acessos, MEDICO e GESTOR). Não
 * mostra nada clínico: quem leu, de qual atleta e quando.
 */
@Component({
  selector: 'app-acessos-dado-medico',
  imports: [RouterLink, MatButton, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (medico) {
      <a routerLink="/departamento-medico" class="voltar">
        <app-icone nome="voltar" />Departamento médico
      </a>
    }
    <header class="pagina-topo">
      <div>
        <h1>Acessos ao dado médico</h1>
        <p class="subtitulo">
          Cada leitura de diagnóstico ou tratamento, por usuário e atleta. Registro permanente.
        </p>
      </div>
    </header>

    <section class="painel" aria-labelledby="titulo-trilha">
      <div class="painel-titulo">
        <h2 id="titulo-trilha">Trilha de auditoria</h2>
        <span class="nota">{{ total() }} {{ total() === 1 ? 'registro' : 'registros' }}</span>
      </div>
      @if (acessos(); as lista) {
        <table>
          <thead>
            <tr>
              <th scope="col">Quando</th>
              <th scope="col">Usuário</th>
              <th scope="col">Atleta</th>
            </tr>
          </thead>
          <tbody>
            @for (a of lista; track a.id) {
              <tr>
                <td class="quando">{{ quando(a.acessadoEm) }}</td>
                <td>{{ a.usuarioNome }}</td>
                <td>
                  <a [routerLink]="['/elenco', a.atletaId]">{{ a.atletaNome }}</a>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3" class="vazio">Nenhum acesso registrado.</td>
              </tr>
            }
          </tbody>
        </table>
        @if (total() > lista.length) {
          <div class="mais">
            <button mat-stroked-button type="button" (click)="carregarMais()">Carregar mais</button>
          </div>
        }
      }
    </section>
  `,
  styles: `
    .nota {
      font-size: 0.8125rem;
      color: var(--gf-tinta-suave);
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      padding: 0.75rem 1.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: var(--gf-tinta-suave);
      text-align: left;
      text-transform: uppercase;
      border-bottom: 1px solid var(--gf-borda);
    }
    td {
      padding: 0.75rem 1.5rem;
      border-bottom: 1px solid var(--gf-borda-suave);
    }
    tbody tr:last-child td {
      border-bottom: 0;
    }
    .quando {
      font-variant-numeric: tabular-nums;
      color: var(--gf-tinta-suave);
      white-space: nowrap;
    }
    td a {
      font-weight: 600;
      color: var(--gf-tinta);
      text-decoration: none;
    }
    td a:hover {
      text-decoration: underline;
    }
    .vazio {
      padding: 2rem;
      color: var(--gf-tinta-suave);
      text-align: center;
    }
    .mais {
      display: flex;
      justify-content: center;
      padding: 1rem;
      border-top: 1px solid var(--gf-borda-suave);
    }
    @media (max-width: 40rem) {
      th,
      td {
        padding: 0.625rem 0.75rem;
        font-size: 0.875rem;
      }
    }
  `,
})
export default class AcessosDadoMedico implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  protected readonly medico = inject(Sessao).temPerfil(['MEDICO']);

  protected readonly acessos = signal<AcessoDadoMedicoResposta[] | null>(null);
  protected readonly total = signal(0);
  private pagina = 0;

  ngOnInit(): void {
    this.carregar();
  }

  protected quando(iso: string): string {
    return FORMATO.format(new Date(iso)).replace(',', ' ·');
  }

  protected carregarMais(): void {
    this.pagina++;
    this.carregar();
  }

  private carregar(): void {
    listarAcessosDadoMedico(this.http, this.raiz, {
      pagina: this.pagina,
      tamanho: TAMANHO,
    }).subscribe({
      next: (r) => {
        this.acessos.update((atual) => [
          ...(this.pagina === 0 ? [] : (atual ?? [])),
          ...r.body.itens,
        ]);
        this.total.set(r.body.totalItens);
      },
      error: () => this.acessos.set([]),
    });
  }
}

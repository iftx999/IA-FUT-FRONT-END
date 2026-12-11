import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin, map } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterClube } from '../../api/fn/clube/obter-clube';
import { listarLesoesDoAtleta } from '../../api/fn/departamento-medico/listar-lesoes-do-atleta';
import { obterAtleta } from '../../api/fn/elenco/obter-atleta';
import { obterCopiaDosDados } from '../../api/fn/privacidade/obter-copia-dos-dados';
import { SecaoDeDadosResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { FUSO } from '../calendario/datas';
import { secoesClinicas } from './rotulos';

interface Copia {
  readonly atleta: string;
  readonly geradaEm: string;
  readonly secoes: readonly SecaoDeDadosResposta[];
  readonly fora: readonly string[];
}

const MOMENTO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  dateStyle: 'short',
  timeStyle: 'short',
});

/**
 * Cópia dos dados pessoais para entregar ao atleta (rota /elenco/:id/dados, T040). O GESTOR recebe tudo,
 * menos a parte clínica; o MEDICO, só a parte clínica, e a leitura entra na trilha. O PDF é a impressão
 * do navegador. Os dados ficam só em memória.
 */
@Component({
  selector: 'app-copia-dos-dados',
  imports: [RouterLink, MatButton, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './copia-dos-dados.html',
  styleUrl: './copia-dos-dados.scss',
})
export default class CopiaDosDados implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  readonly id = input.required<string>();
  protected readonly clinica = inject(Sessao).temPerfil(['MEDICO']);
  protected readonly copia = signal<Copia | null>(null);
  protected readonly clube = signal('');
  protected readonly erro = signal<string | null>(null);

  ngOnInit(): void {
    (this.clinica ? this.parteClinica() : this.parteGeral()).subscribe({
      next: (c) => this.copia.set(c),
      error: (e: HttpErrorResponse) =>
        this.erro.set(
          e.status === 404
            ? 'Atleta não encontrado. O link pode estar errado.'
            : 'Não foi possível montar a cópia. Recarregue a página.',
        ),
    });
    obterClube(this.http, this.raiz).subscribe({
      next: (r) => this.clube.set(r.body.nome),
      // Sem o nome do clube a cópia continua valendo.
      error: () => undefined,
    });
  }

  protected quando(iso: string): string {
    return MOMENTO.format(new Date(iso));
  }

  protected imprimir(): void {
    window.print();
  }

  private parteGeral(): Observable<Copia> {
    return obterCopiaDosDados(this.http, this.raiz, { atletaId: this.id() }).pipe(
      map(({ body }) => ({
        atleta: body.atletaNome,
        geradaEm: body.geradaEm,
        secoes: body.secoes,
        fora: body.foraDaCopia,
      })),
    );
  }

  private parteClinica(): Observable<Copia> {
    return forkJoin({
      atleta: obterAtleta(this.http, this.raiz, { id: this.id() }),
      lesoes: listarLesoesDoAtleta(this.http, this.raiz, { atletaId: this.id() }),
    }).pipe(
      map(({ atleta, lesoes }) => ({
        atleta: atleta.body.nome,
        geradaEm: new Date().toISOString(),
        secoes: secoesClinicas(lesoes.body),
        fora: ['Os demais dados do atleta: saem com o gestor do clube.'],
      })),
    );
  }
}

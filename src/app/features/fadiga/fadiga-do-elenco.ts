import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarFadiga } from '../../api/fn/fadiga/listar-fadiga';
import { Fadiga } from './rotulos';

export interface FadigaNaData {
  readonly porAtleta: ReadonlyMap<string, Fadiga>;
  /** O clube ainda usa as regras sugeridas, não revisadas pela preparação física. */
  readonly regrasSugeridas: boolean;
}

const VAZIA: FadigaNaData = { porAtleta: new Map(), regrasSugeridas: false };

/** Fadiga de cada atleta ativo numa data (padrão: hoje). Em erro, devolve vazio: nada é chutado. */
@Injectable({ providedIn: 'root' })
export class FadigaDoElenco {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  carregar(data?: string): Observable<FadigaNaData> {
    return listarFadiga(this.http, this.raiz, data ? { data } : {}).pipe(
      map((r) => ({
        porAtleta: new Map(
          r.body.atletas.map((a) => [
            a.atletaId,
            { nivel: a.nivel, motivos: a.motivos, pendencias: a.pendencias },
          ]),
        ),
        regrasSugeridas: r.body.regrasSugeridas,
      })),
      catchError(() => of(VAZIA)),
    );
  }
}

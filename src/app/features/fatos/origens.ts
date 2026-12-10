import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarOrigensDosDados } from '../../api/fn/fatos-verificados/listar-origens-dos-dados';
import { OrigemDeDadoResposta } from '../../api/models';
import { melhorOrigem } from './rotulos';

/** Mesmo limite do back (OrigensDosDados.MAXIMO_DE_ITENS). */
const MAXIMO = 100;

/** Busca o selo de origem de partidas e cartões que vieram de fonte externa. */
@Injectable({ providedIn: 'root' })
export class OrigensDosDados {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  /** Itens sem origem externa (lançados à mão) não aparecem no mapa. Falha = sem selos. */
  de(itens: readonly string[]): Observable<Map<string, OrigemDeDadoResposta>> {
    const unicos = [...new Set(itens)].slice(0, MAXIMO);
    if (unicos.length === 0) return of(new Map());
    return listarOrigensDosDados(this.http, this.raiz, { item: unicos }).pipe(
      map((r) => melhorOrigem(r.body)),
    );
  }
}

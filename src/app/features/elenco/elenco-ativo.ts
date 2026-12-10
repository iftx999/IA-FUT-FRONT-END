import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarAtletas } from '../../api/fn/elenco/listar-atletas';
import { PaginaRespostaAtletaResposta } from '../../api/models';

/** Maior página que a API aceita; elencos maiores aparecem só com os 100 primeiros nos resumos. */
export const MAXIMO_POR_PAGINA = 100;

/** Elenco ativo inteiro (para resumos e painéis), numa única consulta. */
@Injectable({ providedIn: 'root' })
export class ElencoAtivo {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  carregar(): Observable<PaginaRespostaAtletaResposta> {
    return listarAtletas(this.http, this.raiz, {
      ativo: true,
      pagina: 0,
      tamanho: MAXIMO_POR_PAGINA,
    }).pipe(map((r) => r.body));
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterCargaDoAtleta } from '../../api/fn/carga/obter-carga-do-atleta';
import { removerCarga } from '../../api/fn/carga/remover-carga';
import { CargaDoAtletaResposta, CargaTreinoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { dataBr, rotuloPosicao, siglaPosicao } from '../elenco/rotulos';
import { GraficoDeCarga } from './grafico-de-carga';
import { PERIODOS, Periodo, diaEMes, haQuantosDias, numero, periodo } from './periodo';

/** Carga de um atleta (rota /carga/atletas/:id): cada sessão de treino e cada jogo no período. */
import { FadigaDoElenco } from '../fadiga/fadiga-do-elenco';
import { Fadiga, ROTULO_DO_NIVEL, classeDoNivel } from '../fadiga/rotulos';

@Component({
  selector: 'app-carga-do-atleta',
  imports: [
    RouterLink,
    MatButton,
    MatIconButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    Icone,
    GraficoDeCarga,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carga-do-atleta.html',
  styleUrl: './carga-do-atleta.scss',
})
export default class CargaDoAtleta implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly fadigaDoElenco = inject(FadigaDoElenco);

  /** Da rota. */
  readonly id = input.required<string>();

  protected readonly periodos = PERIODOS;
  protected readonly numero = numero;
  protected readonly dataBr = dataBr;
  protected readonly diaEMes = diaEMes;
  protected readonly haQuantosDias = haQuantosDias;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly rotuloPosicao = rotuloPosicao;

  protected readonly dias = signal<Periodo>(28);
  protected readonly detalhe = signal<CargaDoAtletaResposta | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly removendo = signal(false);
  /** Fadiga de hoje (T017), independente do período escolhido. */
  protected readonly fadiga = signal<Fadiga | null>(null);
  protected readonly rotuloDoNivel = ROTULO_DO_NIVEL;
  protected readonly classeDoNivel = classeDoNivel;

  ngOnInit(): void {
    this.carregar();
    this.fadigaDoElenco
      .carregar()
      .subscribe((f) => this.fadiga.set(f.porAtleta.get(this.id()) ?? null));
  }

  protected mudarPeriodo(dias: Periodo): void {
    this.dias.set(dias);
    this.carregar();
  }

  protected remover(s: CargaTreinoResposta): void {
    this.removendo.set(true);
    removerCarga(this.http, this.raiz, { id: s.id }).subscribe({
      next: () => {
        this.removendo.set(false);
        this.avisos.open('Sessão apagada.', 'Fechar', { duration: 4000 });
        this.carregar();
      },
      error: () => {
        this.removendo.set(false);
        this.avisos.open('Não foi possível apagar a sessão.', 'Fechar', { duration: 6000 });
      },
    });
  }

  private carregar(): void {
    this.erro.set(null);
    const { de, ate } = periodo(this.dias());
    obterCargaDoAtleta(this.http, this.raiz, { id: this.id(), de, ate }).subscribe({
      next: (r) => this.detalhe.set(r.body),
      error: (e: HttpErrorResponse) =>
        this.erro.set(
          e.status === 404
            ? 'Atleta não encontrado no elenco ativo.'
            : 'Não foi possível carregar a carga do atleta.',
        ),
    });
  }
}

import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatOption, MatSelect } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterClube } from '../../api/fn/clube/obter-clube';
import { listarCompeticoes } from '../../api/fn/calendario/listar-competicoes';
import { listarPartidas } from '../../api/fn/calendario/listar-partidas';
import {
  ClubeResposta,
  CompeticaoResposta,
  PaginaRespostaPartidaResposta,
  PartidaResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { DesenhoCampo } from '../../layout/desenho-campo';
import { blocoDeData, dataPorExtenso, distanciaEmDias } from './datas';
import { EscudoTime } from './escudo-time';
import { ROTULO_DESFECHO, desfechoPara, rotuloRodada, rotuloSituacao } from './rotulos';

export const TAMANHO_PAGINA = 20;
export const EDITORES_DO_CALENDARIO = ['GESTOR', 'COMISSAO_TECNICA'] as const;

type Periodo = 'PROXIMAS' | 'PASSADAS';

/** Calendário do clube: próximo jogo em destaque, próximos jogos e resultados, por competição. */
@Component({
  selector: 'app-calendario',
  imports: [
    RouterLink,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatPaginator,
    Icone,
    EscudoTime,
    DesenhoCampo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendario.html',
  styleUrl: './calendario.scss',
})
export default class Calendario implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly destruir = inject(DestroyRef);
  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DO_CALENDARIO);

  protected readonly rotuloSituacao = rotuloSituacao;
  protected readonly rotuloRodada = rotuloRodada;
  protected readonly blocoDeData = blocoDeData;
  protected readonly dataPorExtenso = dataPorExtenso;
  protected readonly distanciaEmDias = distanciaEmDias;
  protected readonly rotuloDesfecho = ROTULO_DESFECHO;

  protected readonly clube = signal<ClubeResposta | null>(null);
  protected readonly competicoes = signal<CompeticaoResposta[] | null>(null);
  /** undefined: carregando; null: nenhum jogo pela frente. */
  protected readonly proximo = signal<PartidaResposta | null | undefined>(undefined);
  protected readonly pagina = signal<PaginaRespostaPartidaResposta | null>(null);
  protected readonly erro = signal(false);
  protected readonly periodo = signal<Periodo>('PROXIMAS');
  protected readonly competicao = signal<string>('');
  protected readonly timeDoClube = computed(() => this.clube()?.time.id ?? null);
  private readonly buscar = new Subject<number>();

  ngOnInit(): void {
    obterClube(this.http, this.raiz).subscribe({ next: (r) => this.clube.set(r.body) });
    listarCompeticoes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => this.competicoes.set(r.body.itens),
      error: () => this.competicoes.set([]),
    });
    // O destaque ignora jogos adiados: mostra o próximo que tem data valendo.
    listarPartidas(this.http, this.raiz, { periodo: 'PROXIMAS', tamanho: 10 })
      .pipe(
        map((r) => r.body.itens.find((p) => p.situacao !== 'ADIADA') ?? null),
        catchError(() => of(null)),
      )
      .subscribe((p) => this.proximo.set(p));

    this.buscar
      .pipe(
        switchMap((numero) =>
          listarPartidas(this.http, this.raiz, {
            periodo: this.periodo(),
            competicaoId: this.competicao() || undefined,
            pagina: numero,
            tamanho: TAMANHO_PAGINA,
          }),
        ),
        takeUntilDestroyed(this.destruir),
      )
      .subscribe({
        next: (r) => {
          this.erro.set(false);
          this.pagina.set(r.body);
        },
        error: () => this.erro.set(true),
      });
    this.buscar.next(0);
  }

  protected mudarPeriodo(periodo: Periodo): void {
    this.periodo.set(periodo);
    this.buscar.next(0);
  }

  protected mudarCompeticao(id: string): void {
    this.competicao.set(id);
    this.buscar.next(0);
  }

  protected mudarPagina(evento: PageEvent): void {
    this.buscar.next(evento.pageIndex);
  }

  protected desfecho(p: PartidaResposta) {
    return desfechoPara(p, this.timeDoClube());
  }

  protected emCasa(p: PartidaResposta): boolean {
    return p.mandante.id === this.timeDoClube();
  }
}

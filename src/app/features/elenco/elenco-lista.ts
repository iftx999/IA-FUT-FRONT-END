import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel, MatPrefix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, map, merge, switchMap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { ListarAtletas$Params, listarAtletas } from '../../api/fn/elenco/listar-atletas';
import { AtletaResposta, PaginaRespostaAtletaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { ElencoAtivo } from './elenco-ativo';
import { ResumoElenco } from './resumo-elenco';
import {
  POSICOES,
  Posicao,
  STATUS,
  StatusAtleta,
  idade,
  rotuloPosicao,
  siglaPosicao,
} from './rotulos';
import { SeloStatus } from './selo-status';

export const TAMANHO_PAGINA = 20;

@Component({
  selector: 'app-elenco-lista',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatPrefix,
    MatInput,
    MatSelect,
    MatOption,
    MatSlideToggle,
    MatPaginator,
    Icone,
    ResumoElenco,
    SeloStatus,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elenco-lista.html',
  styleUrl: './elenco-lista.scss',
})
export default class ElencoLista implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly destruir = inject(DestroyRef);
  protected readonly podeEditar = inject(Sessao).temPerfil(['GESTOR']);
  protected readonly podeVerFonte = inject(Sessao).temPerfil(['GESTOR', 'ANALISTA']);

  protected readonly posicoes = POSICOES;
  protected readonly statusPossiveis = STATUS;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly idade = idade;

  private readonly elencoAtivo = inject(ElencoAtivo);
  protected readonly ativos = signal<{ itens: AtletaResposta[]; total: number } | null>(null);
  protected readonly pagina = signal<PaginaRespostaAtletaResposta | null>(null);
  protected readonly erro = signal(false);
  private readonly irParaPagina = new Subject<number>();

  protected readonly filtros = inject(NonNullableFormBuilder).group({
    nome: '',
    posicao: '' as Posicao | '',
    status: '' as StatusAtleta | '',
    ativo: true,
  });

  ngOnInit(): void {
    this.elencoAtivo
      .carregar()
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe((p) => this.ativos.set({ itens: p.itens, total: p.totalItens }));
    const mudancaDeFiltro = this.filtros.valueChanges.pipe(
      debounceTime(300),
      map(() => JSON.stringify(this.filtros.getRawValue())),
      distinctUntilChanged(),
      map(() => 0),
    );
    merge(mudancaDeFiltro, this.irParaPagina)
      .pipe(
        switchMap((numero) => listarAtletas(this.http, this.raiz, this.parametros(numero))),
        takeUntilDestroyed(this.destruir),
      )
      .subscribe({
        next: (r) => {
          this.erro.set(false);
          this.pagina.set(r.body);
        },
        error: () => this.erro.set(true),
      });
    this.irParaPagina.next(0);
  }

  protected mudarPagina(evento: PageEvent): void {
    this.irParaPagina.next(evento.pageIndex);
  }

  protected abrir(id: string): void {
    void this.router.navigate(['/elenco', id]);
  }

  private parametros(numero: number): ListarAtletas$Params {
    const f = this.filtros.getRawValue();
    return {
      nome: f.nome.trim() || undefined,
      posicao: f.posicao || undefined,
      status: f.status || undefined,
      ativo: f.ativo,
      pagina: numero,
      tamanho: TAMANHO_PAGINA,
    };
  }
}

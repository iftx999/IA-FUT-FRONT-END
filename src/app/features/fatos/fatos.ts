import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatOption, MatSelect } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { ListarFatos$Params, listarFatos } from '../../api/fn/fatos-verificados/listar-fatos';
import { obterFato } from '../../api/fn/fatos-verificados/obter-fato';
import { buscarTimes } from '../../api/fn/times/buscar-times';
import {
  FatoDetalheResposta,
  FatoVerificadoResposta,
  PaginaRespostaFatoVerificadoResposta,
  TimeResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import {
  Confianca,
  EXPLICACAO_CONFIANCA,
  GRUPO_CONFIANCA,
  EXPLICACAO_SITUACAO,
  GRUPO_SITUACAO,
  ROTULO_CONFIANCA,
  ROTULO_EVENTO,
  ROTULO_SITUACAO,
  ROTULO_TIPO_DE_FATO,
  SituacaoDoFato,
  ROTULO_TIPO_DE_FONTE,
  TipoDeFato,
  camposDoValor,
  ICONE_TIPO_DE_FATO,
  momento,
} from './rotulos';

const TAMANHO = 20;

type FiltroDeTipo = TipoDeFato | 'TODOS';

/**
 * Fatos verificados (T014): todo dado externo com fonte, data da coleta e confiança, com filtros e o
 * caminho até a coleta que o trouxe. ANALISTA e GESTOR.
 */
@Component({
  selector: 'app-fatos',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
    MatPaginator,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fatos.html',
  styleUrl: './fatos.scss',
})
export default class Fatos implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly pagina = signal<PaginaRespostaFatoVerificadoResposta | null>(null);
  protected readonly erro = signal(false);
  protected readonly times = signal<TimeResposta[]>([]);
  protected readonly selecionado = signal<FatoVerificadoResposta | null>(null);
  protected readonly detalhe = signal<FatoDetalheResposta | null>(null);
  protected readonly erroDetalhe = signal(false);

  protected readonly tipos: readonly { valor: FiltroDeTipo; rotulo: string }[] = [
    { valor: 'TODOS', rotulo: 'Todos' },
    { valor: 'RESULTADO', rotulo: 'Resultados' },
    { valor: 'CARTAO', rotulo: 'Cartões' },
    { valor: 'PENALTI', rotulo: 'Pênaltis' },
    { valor: 'ESCALACAO', rotulo: 'Escalações usadas' },
    { valor: 'LESAO_INFORMADA', rotulo: 'Lesões informadas' },
    { valor: 'SUSPENSAO', rotulo: 'Suspensões' },
    { valor: 'RETORNO', rotulo: 'Retornos' },
    { valor: 'PROVAVEL_ESCALACAO', rotulo: 'Prováveis escalações' },
    { valor: 'MUDANCA_TATICA', rotulo: 'Mudanças táticas' },
  ];
  protected readonly confiancas: readonly Confianca[] = [
    'OFICIAL',
    'CONFIRMADO_POR_VARIAS',
    'RUMOR',
  ];
  protected readonly rotuloConfianca = ROTULO_CONFIANCA;
  protected readonly rotuloSituacao = ROTULO_SITUACAO;
  protected readonly explicacaoSituacao = EXPLICACAO_SITUACAO;
  protected readonly grupoSituacao = GRUPO_SITUACAO;
  protected readonly rotuloEvento = ROTULO_EVENTO;
  protected readonly situacoes: readonly SituacaoDoFato[] = [
    'VIGENTE',
    'EM_CONFLITO',
    'CONTESTADO',
    'SUBSTITUIDO',
  ];
  protected readonly explicacaoConfianca = EXPLICACAO_CONFIANCA;
  protected readonly grupoConfianca = GRUPO_CONFIANCA;
  protected readonly rotuloTipo = ROTULO_TIPO_DE_FATO;
  protected readonly rotuloFonte = ROTULO_TIPO_DE_FONTE;
  protected readonly camposDoValor = camposDoValor;
  protected readonly iconeDoTipo = ICONE_TIPO_DE_FATO;
  protected readonly momento = momento;

  protected readonly filtros = inject(NonNullableFormBuilder).group({
    tipo: ['TODOS' as FiltroDeTipo],
    confianca: ['' as Confianca | ''],
    situacao: ['' as SituacaoDoFato | ''],
    timeId: [''],
    de: [''],
    ate: [''],
  });

  private paginaAtual = 0;

  constructor() {
    this.filtros.valueChanges.pipe(debounceTime(150)).subscribe(() => {
      this.paginaAtual = 0;
      this.carregar();
    });
  }

  ngOnInit(): void {
    this.carregar();
    buscarTimes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => this.times.set(r.body.itens),
      error: () => this.times.set([]),
    });
  }

  protected limpar(): void {
    this.filtros.reset();
  }

  protected mudarPagina(e: PageEvent): void {
    this.paginaAtual = e.pageIndex;
    this.carregar();
  }

  protected abrir(fato: FatoVerificadoResposta): void {
    if (this.selecionado()?.id === fato.id) {
      this.fechar();
      return;
    }
    this.selecionado.set(fato);
    this.detalhe.set(null);
    this.erroDetalhe.set(false);
    // Em tela estreita o detalhe fica acima da lista: leva o usuário até ele.
    if (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 1100px)').matches) {
      setTimeout(() =>
        document.getElementById('detalhe-fato')?.scrollIntoView?.({ behavior: 'smooth' }),
      );
    }
    obterFato(this.http, this.raiz, { id: fato.id }).subscribe({
      next: (r) => {
        if (this.selecionado()?.id === fato.id) this.detalhe.set(r.body);
      },
      error: () => this.erroDetalhe.set(true),
    });
  }

  protected fechar(): void {
    this.selecionado.set(null);
    this.detalhe.set(null);
  }

  /** "a1b2c3d4…" para mostrar ids e hashes sem ocupar a linha toda. */
  protected curto(valor: string | null | undefined): string {
    return valor ? `${valor.slice(0, 12)}…` : '–';
  }

  private carregar(): void {
    const f = this.filtros.getRawValue();
    const params: ListarFatos$Params = { pagina: this.paginaAtual, tamanho: TAMANHO };
    if (f.tipo !== 'TODOS') params.tipo = f.tipo;
    if (f.confianca) params.confianca = f.confianca;
    if (f.situacao) params.situacao = f.situacao;
    if (f.timeId) params.timeId = f.timeId;
    if (f.de) params.de = f.de;
    if (f.ate) params.ate = f.ate;
    this.erro.set(false);
    listarFatos(this.http, this.raiz, params).subscribe({
      next: (r) => {
        this.pagina.set(r.body);
        const sel = this.selecionado();
        if (sel && !r.body.itens.some((i) => i.id === sel.id)) this.fechar();
      },
      error: () => this.erro.set(true),
    });
  }
}

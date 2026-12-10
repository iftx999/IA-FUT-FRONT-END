import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { alterarQuemAdicionaFontes } from '../../api/fn/ingestao/alterar-quem-adiciona-fontes';
import { atualizarFonteDeDados } from '../../api/fn/ingestao/atualizar-fonte-de-dados';
import { cadastrarFonteDeDados } from '../../api/fn/ingestao/cadastrar-fonte-de-dados';
import { listarFontesDeDados } from '../../api/fn/ingestao/listar-fontes-de-dados';
import { obterCatalogoDeFontes } from '../../api/fn/ingestao/obter-catalogo-de-fontes';
import { definirSituacaoDaFonte } from '../../api/fn/painel-de-fontes/definir-situacao-da-fonte';
import { CatalogoDeFontesResposta, FonteDadosResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import {
  descreverHorarios,
  horasParaMinutos,
  ModoDeUso,
  MODOS,
  pesoEmPorcentagem,
  QUEM_ADICIONA,
  QuemAdiciona,
  rotuloModo,
  rotuloQuem,
  rotuloTipo,
  site,
  TipoDeFonte,
  TIPOS,
} from './rotulos';

/** Horários padrão de coleta ao adicionar: 48 h, 24 h e 2 h antes do jogo (docs/03). */
const HORARIOS_PADRAO = '48, 24, 2';

/**
 * Catálogo de fontes do clube (T020): de onde a IA busca informação. Adicionar segue a regra do clube
 * (padrão: gestor e analista); ajustar peso e modo é do gestor; ativar e pausar, do gestor e do analista.
 */
@Component({
  selector: 'app-catalogo-de-fontes',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatCheckbox,
    MatError,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
    MatSlideToggle,
    RouterLink,
    Icone,
  ],
  templateUrl: './catalogo-de-fontes.html',
  styleUrl: './catalogo-de-fontes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CatalogoDeFontes {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly sessao = inject(Sessao);

  protected readonly ehGestor = this.sessao.temPerfil(['GESTOR']);
  protected readonly podePausar = this.sessao.temPerfil(['GESTOR', 'ANALISTA']);
  protected readonly tipos = TIPOS;
  protected readonly modos = MODOS;
  protected readonly opcoesQuem = QUEM_ADICIONA;
  protected readonly rotuloTipo = rotuloTipo;
  protected readonly rotuloModo = rotuloModo;
  protected readonly rotuloQuem = rotuloQuem;
  protected readonly pesoEmPorcentagem = pesoEmPorcentagem;
  protected readonly descreverHorarios = descreverHorarios;
  protected readonly site = site;

  protected readonly catalogo = signal<CatalogoDeFontesResposta | null>(null);
  protected readonly fontes = signal<FonteDadosResposta[] | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly adicionando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erroDoFormulario = signal<string | null>(null);
  protected readonly ajustando = signal<string | null>(null);
  protected readonly erroDoAjuste = signal<{ id: string; texto: string } | null>(null);

  protected readonly formulario = new FormGroup({
    tipo: new FormControl<TipoDeFonte>('IMPRENSA', { nonNullable: true }),
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    conector: new FormControl('rss', { nonNullable: true, validators: Validators.required }),
    url: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
    peso: new FormControl<number | null>(null, [Validators.min(0), Validators.max(1)]),
    modo: new FormControl<ModoDeUso | null>(null),
    horarios: new FormControl(HORARIOS_PADRAO, { nonNullable: true }),
    direito: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
  });

  protected readonly ajuste = new FormGroup({
    peso: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(1),
    ]),
    modo: new FormControl<ModoDeUso>('SO_ALERTAR', { nonNullable: true }),
  });

  private readonly tipoEscolhido = signal<TipoDeFonte>('IMPRENSA');
  private readonly conectorEscolhido = signal('rss');

  protected readonly padraoDoTipo = computed(
    () => this.catalogo()?.tipos.find((t) => t.tipo === this.tipoEscolhido()) ?? null,
  );
  protected readonly confiancaDoTipo = computed(
    () => TIPOS.find((t) => t.valor === this.tipoEscolhido())?.confianca.toLowerCase() ?? '',
  );
  protected readonly conectorAtual = computed(
    () => this.catalogo()?.conectores.find((c) => c.codigo === this.conectorEscolhido()) ?? null,
  );
  /** O conector de teste não aparece para o usuário. */
  protected readonly conectores = computed(
    () => this.catalogo()?.conectores.filter((c) => c.codigo !== 'teste') ?? [],
  );
  protected readonly resumo = computed(() => {
    const lista = this.fontes() ?? [];
    return {
      total: lista.length,
      ativas: lista.filter((f) => f.ativa).length,
      relatorio: lista.filter((f) => f.ativa && f.modoDeUso === 'ALIMENTA_RELATORIO').length,
    };
  });

  constructor() {
    this.formulario.controls.tipo.valueChanges.subscribe((t) => {
      this.tipoEscolhido.set(t);
      // Imprensa sempre nasce "só alertar": o campo some e o servidor aplica o padrão.
      if (this.padraoDoTipo()?.modoFixoNaCriacao) this.formulario.controls.modo.setValue(null);
    });
    this.formulario.controls.conector.valueChanges.subscribe((c) => this.conectorEscolhido.set(c));
    this.carregar();
  }

  protected carregar(): void {
    obterCatalogoDeFontes(this.http, this.raiz).subscribe({
      next: (r) => {
        this.catalogo.set(r.body);
        if (r.body.podeAdicionar || this.podePausar) this.listar();
        else this.fontes.set([]);
      },
      error: (e: HttpErrorResponse) => this.erro.set(mensagem(e)),
    });
  }

  private listar(): void {
    listarFontesDeDados(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => this.fontes.set(r.body.itens),
      error: (e: HttpErrorResponse) => this.erro.set(mensagem(e)),
    });
  }

  protected abrirFormulario(): void {
    this.formulario.reset();
    this.tipoEscolhido.set('IMPRENSA');
    this.conectorEscolhido.set('rss');
    this.erroDoFormulario.set(null);
    this.adicionando.set(true);
  }

  protected fecharFormulario(): void {
    this.adicionando.set(false);
  }

  protected adicionar(): void {
    const v = this.formulario.getRawValue();
    const minutos = horasParaMinutos(v.horarios);
    if (this.formulario.invalid || !minutos) {
      this.formulario.markAllAsTouched();
      if (!minutos)
        this.erroDoFormulario.set('Horários inválidos. Ex.: 48, 24, 2 (horas antes do jogo).');
      return;
    }
    this.salvando.set(true);
    this.erroDoFormulario.set(null);
    cadastrarFonteDeDados(this.http, this.raiz, {
      body: {
        nome: v.nome.trim(),
        tipo: v.tipo,
        conector: v.conector,
        url: v.url.trim() || null,
        pesoDeConfianca: v.peso,
        modoDeUso: v.modo,
        ativa: true,
        antecedenciasMin: minutos,
        direitoDeColetaConfirmado: v.direito,
      },
    }).subscribe({
      next: (r) => {
        this.fontes.update((lista) => ordenar([...(lista ?? []), r.body]));
        this.salvando.set(false);
        this.adicionando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erroDoFormulario.set(mensagem(e));
      },
    });
  }

  protected definirQuem(quem: QuemAdiciona): void {
    alterarQuemAdicionaFontes(this.http, this.raiz, { body: { quemAdiciona: quem } }).subscribe({
      next: (r) => this.catalogo.set(r.body),
      error: (e: HttpErrorResponse) => this.erro.set(mensagem(e)),
    });
  }

  protected alternar(f: FonteDadosResposta, ativa: boolean): void {
    definirSituacaoDaFonte(this.http, this.raiz, { id: f.id, body: { ativa } }).subscribe({
      next: (r) => this.trocar({ ...f, ativa: r.body.ativa }),
      error: (e: HttpErrorResponse) => this.erroDoAjuste.set({ id: f.id, texto: mensagem(e) }),
    });
  }

  protected abrirAjuste(f: FonteDadosResposta): void {
    this.ajuste.reset({ peso: f.pesoDeConfianca, modo: f.modoDeUso });
    this.erroDoAjuste.set(null);
    this.ajustando.set(f.id);
  }

  protected salvarAjuste(f: FonteDadosResposta): void {
    const { peso, modo } = this.ajuste.getRawValue();
    if (this.ajuste.invalid || peso === null) {
      this.ajuste.markAllAsTouched();
      return;
    }
    atualizarFonteDeDados(this.http, this.raiz, {
      id: f.id,
      body: {
        nome: f.nome,
        tipo: f.tipo,
        url: f.url,
        conector: f.conector,
        pesoDeConfianca: peso,
        modoDeUso: modo,
        ativa: f.ativa,
        antecedenciasMin: f.antecedenciasMin,
        direitoDeColetaConfirmado: null,
      },
    }).subscribe({
      next: (r) => {
        this.trocar(r.body);
        this.ajustando.set(null);
      },
      error: (e: HttpErrorResponse) => this.erroDoAjuste.set({ id: f.id, texto: mensagem(e) }),
    });
  }

  private trocar(f: FonteDadosResposta): void {
    this.fontes.update((lista) => (lista ?? []).map((x) => (x.id === f.id ? f : x)));
  }
}

function ordenar(lista: FonteDadosResposta[]): FonteDadosResposta[] {
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function mensagem(e: HttpErrorResponse): string {
  const detalhe = (e.error as { detail?: string } | null)?.detail;
  if (e.status === 403) return 'Seu perfil não pode fazer isso neste clube.';
  return detalhe ?? 'Não foi possível concluir. Tente de novo.';
}

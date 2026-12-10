import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOptgroup, MatOption, MatSelect } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { adicionarAtletaDaFonte } from '../../api/fn/clube-pela-fonte/adicionar-atleta-da-fonte';
import { ligarAtletaDaFonte } from '../../api/fn/clube-pela-fonte/ligar-atleta-da-fonte';
import { listarElencoDaFonte } from '../../api/fn/clube-pela-fonte/listar-elenco-da-fonte';
import { obterVinculoComAFonte } from '../../api/fn/clube-pela-fonte/obter-vinculo-com-a-fonte';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import {
  dataBr,
  hojeIso,
  idade,
  Posicao,
  POSICOES,
  rotuloPosicao,
  SETORES,
} from '../elenco/rotulos';
import { AtletaDaFonte, ElencoDaFonte, Filtro, passaNoFiltro, porSetor } from './rotulos';

/**
 * Elenco sugerido pela fonte (T036): o elenco atual da equipe vinculada na API-Football. O gestor
 * adiciona cada atleta confirmando posição e data (só goleiro vem sugerido) ou liga a um atleta que já
 * estava no elenco. A partir daí, cartões importados do atleta entram sem revisão de nome.
 */
@Component({
  selector: 'app-elenco-pela-fonte',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    MatOptgroup,
    MatOption,
    MatSelect,
    RouterLink,
    Icone,
  ],
  templateUrl: './elenco-pela-fonte.html',
  styleUrl: './elenco-pela-fonte.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ElencoPelaFonte {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly podeAdicionar = inject(Sessao).temPerfil(['GESTOR']);
  protected readonly hoje = hojeIso();
  protected readonly dataBr = dataBr;
  protected readonly idade = idade;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly gruposDePosicao = SETORES.map((s) => ({
    rotulo: s.rotulo,
    posicoes: POSICOES.filter((p) => p.setor === s.valor),
  }));

  /** null: ainda carregando o vínculo; false: o clube não está vinculado a uma equipe da fonte. */
  protected readonly vinculado = signal<boolean | null>(null);
  protected readonly temporada = signal(new Date().getFullYear());
  protected readonly elenco = signal<ElencoDaFonte | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly filtro = signal<Filtro>('TODOS');
  /** Id na fonte do atleta com o formulário de adicionar aberto. */
  protected readonly aberto = signal<string | null>(null);
  protected readonly salvando = signal<string | null>(null);
  protected readonly erroDaLinha = signal<{ id: string; texto: string } | null>(null);

  protected readonly formulario = new FormGroup({
    posicao: new FormControl<Posicao | null>(null, Validators.required),
    dataNascimento: new FormControl<string | null>(null, Validators.required),
  });

  protected readonly grupos = computed(() => {
    const e = this.elenco();
    return e ? porSetor(e.atletas, this.filtro()) : [];
  });
  protected readonly noElenco = computed(
    () => this.elenco()?.atletas.filter((a) => a.noElenco !== null).length ?? 0,
  );
  protected readonly semData = computed(
    () =>
      this.elenco()?.atletas.filter((a) => a.noElenco === null && a.dataNascimento === null)
        .length ?? 0,
  );
  protected readonly vazioNoFiltro = computed(() => {
    const e = this.elenco();
    return !!e && e.atletas.length > 0 && !e.atletas.some((a) => passaNoFiltro(a, this.filtro()));
  });

  constructor() {
    obterVinculoComAFonte(this.http, this.raiz).subscribe({
      next: (r) => {
        const v = r.body;
        this.vinculado.set(!!v.equipeId);
        if (!v.equipeId) return;
        const maisRecente = v.competicoes[0]?.temporada;
        if (maisRecente) this.temporada.set(maisRecente);
        this.carregar();
      },
      error: (e: HttpErrorResponse) => this.erro.set(mensagem(e)),
    });
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.aberto.set(null);
    listarElencoDaFonte(this.http, this.raiz, { temporada: this.temporada() }).subscribe({
      next: (r) => {
        this.elenco.set(r.body);
        this.carregando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(mensagem(e));
      },
    });
  }

  protected abrir(a: AtletaDaFonte): void {
    this.aberto.set(a.id);
    this.erroDaLinha.set(null);
    this.formulario.reset({
      // Só goleiro é sugerido pela fonte; o resto o gestor escolhe.
      posicao: a.posicaoSugerida,
      dataNascimento: a.dataNascimento,
    });
  }

  protected fechar(): void {
    this.aberto.set(null);
    this.erroDaLinha.set(null);
  }

  protected adicionar(a: AtletaDaFonte): void {
    const { posicao, dataNascimento } = this.formulario.getRawValue();
    if (this.formulario.invalid || !posicao || !dataNascimento) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.salvando.set(a.id);
    this.erroDaLinha.set(null);
    adicionarAtletaDaFonte(this.http, this.raiz, {
      atletaNaFonteId: a.id,
      body: { temporada: this.temporada(), posicao, dataNascimento },
    }).subscribe({
      next: (r) => this.trocar(r.body),
      error: (e: HttpErrorResponse) => this.falhou(a, e),
    });
  }

  protected ligar(a: AtletaDaFonte): void {
    if (!a.homonimo) return;
    this.salvando.set(a.id);
    this.erroDaLinha.set(null);
    ligarAtletaDaFonte(this.http, this.raiz, {
      atletaNaFonteId: a.id,
      body: { temporada: this.temporada(), atletaId: a.homonimo.id },
    }).subscribe({
      next: (r) => this.trocar(r.body),
      error: (e: HttpErrorResponse) => this.falhou(a, e),
    });
  }

  /** Troca a linha pela resposta e tira o homônimo que acabou de ser ligado das outras linhas. */
  private trocar(linha: AtletaDaFonte): void {
    const e = this.elenco();
    if (e) {
      const ligado = linha.noElenco?.id;
      this.elenco.set({
        ...e,
        atletas: e.atletas.map((x) =>
          x.id === linha.id
            ? linha
            : x.homonimo && x.homonimo.id === ligado
              ? { ...x, homonimo: null }
              : x,
        ),
      });
    }
    this.salvando.set(null);
    this.aberto.set(null);
  }

  private falhou(a: AtletaDaFonte, e: HttpErrorResponse): void {
    this.salvando.set(null);
    this.erroDaLinha.set({ id: a.id, texto: mensagem(e) });
  }
}

function mensagem(e: HttpErrorResponse): string {
  const detalhe = (e.error as { detail?: string } | null)?.detail;
  if (e.status === 502) return 'A API-Football não respondeu agora. Tente de novo em instantes.';
  return detalhe ?? 'Não foi possível concluir. Tente de novo.';
}

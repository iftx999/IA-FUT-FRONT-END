import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarCompeticao } from '../../api/fn/calendario/atualizar-competicao';
import { cadastrarCompeticao } from '../../api/fn/calendario/cadastrar-competicao';
import { listarCompeticoes } from '../../api/fn/calendario/listar-competicoes';
import { CompeticaoRequisicao, CompeticaoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { EDITORES_DO_CALENDARIO } from './calendario';
import { FUSO } from './datas';
import { TIPOS_DE_COMPETICAO, TipoCompeticao, rotuloTipo } from './rotulos';

/**
 * Padrão de uma competição nova, o mesmo do back (RegulamentoDisciplinar.PADRAO). O valor que vale
 * é o salvo em cada competição; ver docs/08-regras-disciplinares.md.
 */
export const REGULAMENTO_PADRAO: {
  readonly amarelosParaSuspensao: number;
  readonly jogosPorVermelho: number;
} = { amarelosParaSuspensao: 3, jogosPorVermelho: 1 };
const MAXIMO_REGULAMENTO = 20;

/** Ano corrente no fuso do calendário. */
function anoAtual(): number {
  return Number(new Intl.DateTimeFormat('en', { timeZone: FUSO, year: 'numeric' }).format());
}

/** Competições do clube: lista para todos; cadastro e edição para GESTOR e COMISSAO_TECNICA. */
@Component({
  selector: 'app-competicoes',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './competicoes.html',
  styleUrl: './competicoes.scss',
})
export default class Competicoes implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DO_CALENDARIO);

  protected readonly tipos = TIPOS_DE_COMPETICAO;
  protected readonly rotuloTipo = rotuloTipo;
  protected readonly maximoRegulamento = MAXIMO_REGULAMENTO;
  protected readonly competicoes = signal<CompeticaoResposta[] | null>(null);
  /** Competição em edição; null quando o formulário cadastra uma nova. */
  protected readonly editando = signal<CompeticaoResposta | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erroNome = signal<string | null>(null);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    serie: ['' as 'A' | 'B' | ''],
    temporada: [anoAtual(), [Validators.required, Validators.min(1900), Validators.max(2100)]],
    tipo: ['PONTOS_CORRIDOS' as TipoCompeticao, [Validators.required]],
    amarelosParaSuspensao: [
      REGULAMENTO_PADRAO.amarelosParaSuspensao,
      [Validators.required, Validators.min(1), Validators.max(MAXIMO_REGULAMENTO)],
    ],
    jogosPorVermelho: [
      REGULAMENTO_PADRAO.jogosPorVermelho,
      [Validators.required, Validators.min(0), Validators.max(MAXIMO_REGULAMENTO)],
    ],
    zerarAmarelosNaRodada: [null as number | null, [Validators.min(1)]],
  });

  ngOnInit(): void {
    this.carregar();
  }

  protected editar(c: CompeticaoResposta): void {
    this.editando.set(c);
    this.erroNome.set(null);
    this.formulario.reset({
      nome: c.nome,
      serie: c.serie ?? '',
      temporada: c.temporada,
      tipo: c.tipo,
      amarelosParaSuspensao: c.amarelosParaSuspensao,
      jogosPorVermelho: c.jogosPorVermelho,
      zerarAmarelosNaRodada: c.zerarAmarelosNaRodada,
    });
  }

  protected nova(): void {
    this.editando.set(null);
    this.erroNome.set(null);
    this.formulario.reset();
  }

  protected salvar(): void {
    this.formulario.controls.nome.setValue(this.formulario.controls.nome.value.trim());
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const f = this.formulario.getRawValue();
    const body: CompeticaoRequisicao = {
      nome: f.nome,
      serie: f.serie || null,
      temporada: f.temporada,
      tipo: f.tipo,
      amarelosParaSuspensao: f.amarelosParaSuspensao,
      jogosPorVermelho: f.jogosPorVermelho,
      zerarAmarelosNaRodada: f.zerarAmarelosNaRodada || null,
    };
    const atual = this.editando();
    this.salvando.set(true);
    this.erroNome.set(null);
    (atual
      ? atualizarCompeticao(this.http, this.raiz, { id: atual.id, body })
      : cadastrarCompeticao(this.http, this.raiz, { body })
    ).subscribe({
      next: () => {
        this.salvando.set(false);
        this.avisos.open(atual ? 'Competição atualizada.' : 'Competição cadastrada.', 'Fechar', {
          duration: 4000,
        });
        this.nova();
        this.carregar();
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        if (e.status === 409) {
          this.erroNome.set('Já existe uma competição com esse nome nesta temporada.');
        } else {
          this.avisos.open('Não foi possível salvar. Confira os dados.', 'Fechar', {
            duration: 6000,
          });
        }
      },
    });
  }

  private carregar(): void {
    listarCompeticoes(this.http, this.raiz, { tamanho: 100 }).subscribe({
      next: (r) => this.competicoes.set(r.body.itens),
      error: () => this.competicoes.set([]),
    });
  }
}

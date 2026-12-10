import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterRegrasDeFadiga } from '../../api/fn/fadiga/obter-regras-de-fadiga';
import { salvarRegrasDeFadiga } from '../../api/fn/fadiga/salvar-regras-de-fadiga';
import { RegraDeFadigaResposta, RegrasDeFadigaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { Perfil } from '../../core/auth/perfis';
import { Sessao } from '../../core/auth/sessao';
import { FadigaDoElenco, FadigaNaData } from './fadiga-do-elenco';
import {
  JANELA_MAXIMA,
  NivelDeFadiga,
  ORDEM_DOS_TIPOS,
  ROTULO_DO_NIVEL,
  TIPOS,
  TipoDeRegra,
  classeDoNivel,
  fraseDaRegra,
} from './rotulos';

export const EDITORES_DA_FADIGA: readonly Perfil[] = ['GESTOR', 'PREPARACAO_FISICA'];
const MAXIMO_DE_REGRAS = 20;
const NIVEIS: readonly NivelDeFadiga[] = ['ALTA', 'MEDIA', 'BAIXA', 'NAO_CALCULADO'];

/** Janela obrigatória (1 a 56) menos no intervalo; limite obrigatório na regra ativa. */
function regraValida(c: AbstractControl): ValidationErrors | null {
  const v = (c as FormGroup).getRawValue() as {
    tipo: TipoDeRegra;
    janelaDias: number | null;
    limite: number | null;
    ativa: boolean;
  };
  const tipo = TIPOS[v.tipo];
  const erros: ValidationErrors = {};
  if (
    tipo.usaJanela &&
    (v.janelaDias == null || v.janelaDias < 1 || v.janelaDias > JANELA_MAXIMA)
  ) {
    erros['janela'] = true;
  }
  if (v.limite == null) {
    if (v.ativa) erros['limite'] = 'obrigatorio';
  } else if (v.limite <= 0 || v.limite > tipo.maximo) {
    erros['limite'] = 'faixa';
  } else if (tipo.inteiro && !Number.isInteger(v.limite)) {
    erros['limite'] = 'inteiro';
  }
  return Object.keys(erros).length > 0 ? erros : null;
}

/**
 * Regras de fadiga do clube (rota /carga/fadiga). Preparação física e gestor editam; a comissão
 * técnica só lê. Enquanto o clube não salvar, valem as regras sugeridas, marcadas para revisão.
 */
@Component({
  selector: 'app-regras-de-fadiga',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatIconButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatSuffix,
    MatInput,
    MatSelect,
    MatOption,
    MatSlideToggle,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regras-de-fadiga.html',
  styleUrl: './regras-de-fadiga.scss',
})
export default class RegrasDeFadiga {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly fadigaDoElenco = inject(FadigaDoElenco);

  protected readonly podeEditar = inject(Sessao).temPerfil(EDITORES_DA_FADIGA);
  protected readonly tipos = TIPOS;
  protected readonly ordemDosTipos = ORDEM_DOS_TIPOS;
  protected readonly rotuloDoNivel = ROTULO_DO_NIVEL;
  protected readonly classeDoNivel = classeDoNivel;
  protected readonly niveis = NIVEIS;
  protected readonly janelaMaxima = JANELA_MAXIMA;
  protected readonly maximoDeRegras = MAXIMO_DE_REGRAS;

  protected readonly config = signal<RegrasDeFadigaResposta | null>(null);
  protected readonly hoje = signal<FadigaNaData | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly erroDeCarga = signal(false);

  protected readonly regras: FormArray<ReturnType<RegrasDeFadiga['novaRegra']>> = this.fb.array<
    ReturnType<RegrasDeFadiga['novaRegra']>
  >([]);
  /** Valor do formulário como sinal, para as frases e o rodapé acompanharem a edição. */
  private readonly valores = toSignal(this.regras.valueChanges.pipe(startWith(null)));

  protected readonly frases = computed(() => {
    this.valores();
    return this.regras.controls.map((g) => fraseDaRegra(g.getRawValue()));
  });

  protected readonly contagem = computed(() => {
    const f = this.hoje();
    if (!f) return null;
    const c: Record<NivelDeFadiga, number> = { ALTA: 0, MEDIA: 0, BAIXA: 0, NAO_CALCULADO: 0 };
    f.porAtleta.forEach((v) => c[v.nivel]++);
    return c;
  });

  constructor() {
    this.carregar();
  }

  protected adicionar(): void {
    this.regras.push(
      this.novaRegra({
        tipo: 'MINUTOS_JOGADOS',
        janelaDias: 7,
        limite: undefined,
        nivel: 'MEDIA',
        ativa: true,
      }),
    );
    this.regras.markAsDirty();
  }

  protected tirar(i: number): void {
    this.regras.removeAt(i);
    this.regras.markAsDirty();
  }

  protected restaurarSugestao(): void {
    const c = this.config();
    if (!c) return;
    this.preencher(c.sugestao);
    this.regras.markAsDirty();
  }

  protected desfazer(): void {
    const c = this.config();
    if (c) this.preencher(c.regras);
  }

  /** Ao trocar o tipo, o intervalo perde a janela e os outros ganham uma. */
  protected mudouTipo(i: number): void {
    const g = this.regras.at(i);
    const tipo = TIPOS[g.controls.tipo.value];
    if (!tipo.usaJanela) {
      g.controls.janelaDias.setValue(null);
      g.controls.janelaDias.disable();
    } else {
      g.controls.janelaDias.enable();
      if (g.controls.janelaDias.value == null) g.controls.janelaDias.setValue(7);
    }
  }

  protected erroDoLimite(i: number): string {
    const e = this.regras.at(i).errors?.['limite'];
    const tipo = TIPOS[this.regras.at(i).controls.tipo.value];
    if (e === 'obrigatorio') return 'Regra ativa precisa de limite.';
    if (e === 'inteiro') return 'Use um número inteiro.';
    return `De 1 a ${tipo.maximo.toLocaleString('pt-BR')}.`;
  }

  protected salvar(): void {
    if (this.regras.invalid) {
      this.regras.markAllAsTouched();
      this.erro.set('Corrija as regras marcadas antes de salvar.');
      return;
    }
    this.salvando.set(true);
    this.erro.set(null);
    salvarRegrasDeFadiga(this.http, this.raiz, {
      body: {
        regras: this.regras.controls.map((g) => {
          const v = g.getRawValue();
          return {
            tipo: v.tipo,
            janelaDias: TIPOS[v.tipo].usaJanela ? (v.janelaDias ?? undefined) : undefined,
            limite: v.limite ?? undefined,
            nivel: v.nivel,
            ativa: v.ativa,
          };
        }),
      },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.aplicar(r.body);
        this.avisos.open('Regras de fadiga salvas.', 'Fechar', { duration: 4000 });
        this.carregarHoje();
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          e.status === 400 && detalhe
            ? `Não foi possível salvar: ${detalhe}`
            : 'Não foi possível salvar as regras. Tente de novo.',
        );
      },
    });
  }

  private novaRegra(r: {
    tipo: TipoDeRegra;
    janelaDias?: number | null;
    limite?: number | null;
    nivel: 'MEDIA' | 'ALTA';
    ativa: boolean;
  }) {
    const g = this.fb.group(
      {
        ativa: [r.ativa],
        tipo: [r.tipo],
        janelaDias: this.fb.control<number | null>(r.janelaDias ?? null),
        limite: this.fb.control<number | null>(r.limite ?? null),
        nivel: this.fb.control<'MEDIA' | 'ALTA'>(r.nivel),
      },
      { validators: regraValida },
    );
    if (!TIPOS[r.tipo].usaJanela) g.controls.janelaDias.disable();
    if (!this.podeEditar) g.disable();
    return g;
  }

  private preencher(regras: readonly RegraDeFadigaResposta[]): void {
    this.regras.clear();
    regras.forEach((r) => this.regras.push(this.novaRegra(r)));
    this.regras.markAsPristine();
    this.erro.set(null);
  }

  private aplicar(c: RegrasDeFadigaResposta): void {
    this.config.set(c);
    this.preencher(c.regras);
  }

  private carregar(): void {
    obterRegrasDeFadiga(this.http, this.raiz).subscribe({
      next: (r) => this.aplicar(r.body),
      error: () => this.erroDeCarga.set(true),
    });
    this.carregarHoje();
  }

  private carregarHoje(): void {
    this.fadigaDoElenco.carregar().subscribe((f) => this.hoje.set(f));
  }
}

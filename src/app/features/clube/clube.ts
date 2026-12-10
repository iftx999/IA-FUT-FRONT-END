import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAnchor, MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarClube } from '../../api/fn/clube/atualizar-clube';
import { atualizarCoresDoClube } from '../../api/fn/clube/atualizar-cores-do-clube';
import { enviarEscudoDoClube } from '../../api/fn/clube/enviar-escudo-do-clube';
import { obterClube } from '../../api/fn/clube/obter-clube';
import { removerEscudoDoClube } from '../../api/fn/clube/remover-escudo-do-clube';
import { ClubeAtualizacao, ClubeResposta } from '../../api/models';
import { Sessao } from '../../core/auth/sessao';
import { calcularTema, ehCorValida } from '../../core/tema/cores';
import { TemaDoClube } from '../../core/tema/tema-do-clube';
import { Icone } from '../../compartilhado/icone';
import { PreviaDoTema } from './previa-do-tema';
import { AcessoAoRelatorio } from '../adversario/acesso-ao-relatorio';

type Serie = ClubeAtualizacao['serie'];

/** Tamanho máximo do escudo, igual ao padrão do back-end (`gf.clube.escudo.tamanho-maximo`). */
export const TAMANHO_MAXIMO_DO_ESCUDO = 512 * 1024;
export const TIPOS_DO_ESCUDO = ['image/png', 'image/jpeg', 'image/webp'];
const HEX = /^\s*#?[0-9a-fA-F]{6}\s*$/;

/** Dados básicos, cores e escudo do clube. Edição só para GESTOR; o back-end valida o perfil. */
@Component({
  selector: 'app-clube',
  imports: [
    AcessoAoRelatorio,
    ReactiveFormsModule,
    MatButton,
    MatAnchor,
    RouterLink,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
    Icone,
    PreviaDoTema,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clube.html',
  styleUrl: './clube.scss',
})
export default class Clube implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  protected readonly tema = inject(TemaDoClube);

  private readonly sessao = inject(Sessao);
  protected readonly podeEditar = computed(
    () => !!this.sessao.usuario() && this.sessao.temPerfil(['GESTOR']),
  );
  protected readonly series: readonly Serie[] = ['A', 'B'];
  protected readonly camposDeCor = ['corPrimaria', 'corSecundaria'] as const;
  protected readonly clube = signal<ClubeResposta | null>(null);
  protected readonly erro = signal(false);
  protected readonly salvando = signal(false);
  protected readonly salvandoCores = signal(false);
  protected readonly enviandoEscudo = signal(false);
  protected readonly erroDoEscudo = signal<string | null>(null);
  /** Escudo escolhido e ainda não enviado (pré-visualização local). */
  protected readonly escudoEscolhido = signal<{ arquivo: File; url: string } | null>(null);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly formulario = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    serie: ['A' as Serie, [Validators.required]],
  });
  protected readonly cores = this.fb.group({
    corPrimaria: ['', [Validators.pattern(HEX)]],
    corSecundaria: ['', [Validators.pattern(HEX)]],
  });
  private readonly valoresDasCores = toSignal(this.cores.valueChanges, {
    initialValue: this.cores.getRawValue(),
  });

  protected readonly primaria = computed(() =>
    this.normalizar(this.valoresDasCores().corPrimaria ?? ''),
  );
  protected readonly secundaria = computed(() =>
    this.normalizar(this.valoresDasCores().corSecundaria ?? ''),
  );
  protected readonly avisosDeContraste = computed(() => {
    const p = this.primaria();
    return p ? calcularTema(p, this.secundaria()).avisos : [];
  });
  protected readonly escudoDaPrevia = computed(
    () => this.escudoEscolhido()?.url ?? this.tema.escudo(),
  );

  ngOnInit(): void {
    obterClube(this.http, this.raiz).subscribe({
      next: (r) => this.exibir(r.body),
      error: () => this.erro.set(true),
    });
  }

  ngOnDestroy(): void {
    this.descartarEscudoEscolhido();
  }

  protected salvar(): void {
    const nome = this.formulario.controls.nome.value.trim();
    this.formulario.controls.nome.setValue(nome);
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    atualizarClube(this.http, this.raiz, { body: this.formulario.getRawValue() }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.exibir(r.body);
        this.avisos.open('Dados do clube salvos.', 'Fechar', { duration: 4000 });
      },
      error: () => {
        this.salvando.set(false);
        this.avisos.open('Não foi possível salvar. Confira os dados.', 'Fechar', {
          duration: 6000,
        });
      },
    });
  }

  /** O seletor nativo devolve minúsculas; o campo de texto aceita com ou sem #. */
  protected escolherCor(campo: 'corPrimaria' | 'corSecundaria', evento: Event): void {
    const controle = this.cores.controls[campo];
    controle.setValue((evento.target as HTMLInputElement).value.toUpperCase());
    controle.markAsDirty();
  }

  protected limparCor(campo: 'corPrimaria' | 'corSecundaria'): void {
    this.cores.controls[campo].setValue('');
    this.cores.controls[campo].markAsDirty();
    if (campo === 'corPrimaria') {
      this.cores.controls.corSecundaria.setValue('');
    }
  }

  protected salvarCores(): void {
    const primaria = this.primaria();
    const secundaria = this.secundaria();
    if (this.cores.invalid) {
      this.cores.markAllAsTouched();
      return;
    }
    if (secundaria && !primaria) {
      this.avisos.open('Escolha a cor primária antes da secundária.', 'Fechar', {
        duration: 6000,
      });
      return;
    }
    this.salvandoCores.set(true);
    atualizarCoresDoClube(this.http, this.raiz, {
      body: { corPrimaria: primaria, corSecundaria: secundaria },
    }).subscribe({
      next: (r) => {
        this.salvandoCores.set(false);
        this.exibir(r.body);
        this.tema.aplicar(r.body);
        this.avisos.open('Cores salvas. O app já está com o tema do clube.', 'Fechar', {
          duration: 4000,
        });
      },
      error: () => {
        this.salvandoCores.set(false);
        this.avisos.open('Não foi possível salvar as cores. Confira os valores.', 'Fechar', {
          duration: 6000,
        });
      },
    });
  }

  protected escolherEscudo(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    this.erroDoEscudo.set(null);
    if (!arquivo) return;
    if (!TIPOS_DO_ESCUDO.includes(arquivo.type)) {
      this.erroDoEscudo.set('Use uma imagem PNG, JPEG ou WebP.');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_DO_ESCUDO) {
      this.erroDoEscudo.set(
        `A imagem tem ${Math.ceil(arquivo.size / 1024)} KB; o limite é ${TAMANHO_MAXIMO_DO_ESCUDO / 1024} KB.`,
      );
      return;
    }
    this.descartarEscudoEscolhido();
    this.escudoEscolhido.set({ arquivo, url: URL.createObjectURL(arquivo) });
  }

  protected enviarEscudo(): void {
    const escolhido = this.escudoEscolhido();
    if (!escolhido) return;
    this.enviandoEscudo.set(true);
    enviarEscudoDoClube(this.http, this.raiz, { body: { arquivo: escolhido.arquivo } }).subscribe({
      next: (r) => {
        this.enviandoEscudo.set(false);
        this.descartarEscudoEscolhido();
        this.clube.set(r.body);
        this.tema.aplicar(r.body);
        this.avisos.open('Escudo salvo.', 'Fechar', { duration: 4000 });
      },
      error: (e: HttpErrorResponse) => {
        this.enviandoEscudo.set(false);
        this.erroDoEscudo.set(
          (e.error as { detail?: string } | null)?.detail ??
            'Não foi possível enviar o escudo. Tente de novo.',
        );
      },
    });
  }

  protected cancelarEscudo(): void {
    this.descartarEscudoEscolhido();
    this.erroDoEscudo.set(null);
  }

  protected removerEscudo(): void {
    this.enviandoEscudo.set(true);
    removerEscudoDoClube(this.http, this.raiz).subscribe({
      next: (r) => {
        this.enviandoEscudo.set(false);
        this.clube.set(r.body);
        this.tema.aplicar(r.body);
        this.avisos.open('Escudo removido. Volta a sigla do time.', 'Fechar', { duration: 4000 });
      },
      error: () => {
        this.enviandoEscudo.set(false);
        this.erroDoEscudo.set('Não foi possível remover o escudo. Tente de novo.');
      },
    });
  }

  private descartarEscudoEscolhido(): void {
    const atual = this.escudoEscolhido();
    if (atual) URL.revokeObjectURL(atual.url);
    this.escudoEscolhido.set(null);
  }

  private normalizar(valor: string): string | null {
    const v = valor.trim();
    if (!v) return null;
    const comCerquilha = v.startsWith('#') ? v : `#${v}`;
    return ehCorValida(comCerquilha) ? comCerquilha.toUpperCase() : null;
  }

  private exibir(clube: ClubeResposta): void {
    this.clube.set(clube);
    this.formulario.reset({ nome: clube.nome, serie: clube.serie });
    this.cores.reset({
      corPrimaria: clube.corPrimaria ?? '',
      corSecundaria: clube.corSecundaria ?? '',
    });
  }
}

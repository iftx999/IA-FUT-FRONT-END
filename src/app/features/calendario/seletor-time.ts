import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MatAutocomplete,
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatError, MatFormField, MatLabel, MatPrefix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { catchError, debounceTime, filter, map, of, startWith, switchMap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { buscarTimes } from '../../api/fn/times/buscar-times';
import { cadastrarTime } from '../../api/fn/times/cadastrar-time';
import { TimeResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { EscudoTime } from './escudo-time';

const NOVO = '__novo__';
const SUGESTOES = 8;

/** Sigla sugerida para um time novo: três primeiras letras, sem acento. */
export function siglaSugerida(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase();
}

/**
 * Campo de time com busca (os 40 times das Séries A e B já vêm cadastrados). Quem pode editar o
 * calendário cadastra um time que não esteja na lista sem sair do formulário.
 */
@Component({
  selector: 'app-seletor-time',
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatError,
    MatPrefix,
    MatInput,
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatOption,
    MatButton,
    Icone,
    EscudoTime,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field class="campo">
      <mat-label>{{ rotulo() }}</mat-label>
      @if (controle().value; as t) {
        <app-escudo-time
          matPrefix
          class="prefixo"
          [sigla]="t.sigla"
          [nosso]="t.id === timeDoClube()"
        />
      } @else {
        <app-icone matPrefix class="prefixo busca" nome="busca" />
      }
      <input
        matInput
        [formControl]="texto"
        [matAutocomplete]="lista"
        placeholder="Digite para buscar"
        (blur)="aoSair()"
      />
      <mat-autocomplete
        #lista="matAutocomplete"
        [displayWith]="nomeDo"
        (optionSelected)="escolher($event)"
      >
        @for (t of sugestoes(); track t.id) {
          <mat-option [value]="t" [disabled]="t.id === excluir()">
            <span class="opcao">
              <app-escudo-time [sigla]="t.sigla" [nosso]="t.id === timeDoClube()" />{{ t.nome }}
            </span>
          </mat-option>
        }
        @if (podeCadastrar() && termo().length >= 2 && !existeExato()) {
          <mat-option [value]="novo">
            <span class="opcao novo"><app-icone nome="mais" />Cadastrar “{{ termo() }}”</span>
          </mat-option>
        }
      </mat-autocomplete>
      @if (controle().touched && controle().invalid) {
        <mat-error>Escolha um time da lista.</mat-error>
      }
    </mat-form-field>

    @if (cadastrando(); as nome) {
      <div class="cadastro" role="group" aria-label="Cadastrar time">
        <p>
          Novo time: <strong>{{ nome }}</strong>
        </p>
        <mat-form-field class="sigla">
          <mat-label>Sigla</mat-label>
          <input matInput [formControl]="sigla" maxlength="10" />
        </mat-form-field>
        <button mat-flat-button type="button" [disabled]="sigla.invalid" (click)="cadastrar(nome)">
          Cadastrar
        </button>
        <button mat-button type="button" (click)="cadastrando.set(null)">Cancelar</button>
        @if (erroCadastro(); as e) {
          <p class="erro" role="alert">{{ e }}</p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .campo {
      width: 100%;
    }

    .prefixo {
      margin: 0 0.5rem 0 0.75rem;
    }

    .busca {
      color: var(--gf-tinta-suave);
    }

    .opcao {
      display: inline-flex;
      gap: 0.75rem;
      align-items: center;
    }

    .novo {
      font-weight: 600;
      color: var(--gf-destaque);
    }

    .cadastro {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 0.75rem;
      align-items: center;
      padding: 0.75rem;
      margin-top: 0.5rem;
      background: var(--gf-superficie-suave);
      border-radius: 0.75rem;
    }

    .cadastro p {
      flex-basis: 100%;
      margin: 0;
      font-size: 0.875rem;
    }

    .cadastro .sigla {
      width: 7rem;
    }

    .cadastro .erro {
      color: var(--status-critico);
    }
  `,
})
export class SeletorTime implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly destruir = inject(DestroyRef);

  readonly rotulo = input.required<string>();
  readonly controle = input.required<FormControl<TimeResposta | null>>();
  /** Time que não pode ser escolhido (o do outro lado da partida). */
  readonly excluir = input<string | null>(null);
  readonly timeDoClube = input<string | null>(null);
  readonly podeCadastrar = input(false);

  protected readonly novo = NOVO;
  protected readonly texto = new FormControl<string | TimeResposta>('', { nonNullable: true });
  protected readonly sigla = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(10)],
  });
  protected readonly sugestoes = signal<TimeResposta[]>([]);
  protected readonly termo = signal('');
  protected readonly existeExato = signal(false);
  protected readonly cadastrando = signal<string | null>(null);
  protected readonly erroCadastro = signal<string | null>(null);

  protected readonly nomeDo = (t: TimeResposta | string | null): string =>
    typeof t === 'string' ? (t === NOVO ? '' : t) : (t?.nome ?? '');

  ngOnInit(): void {
    const controle = this.controle();
    this.texto.setValue(controle.value ?? '', { emitEvent: false });
    if (controle.disabled) {
      this.texto.disable({ emitEvent: false });
    }
    controle.valueChanges.pipe(takeUntilDestroyed(this.destruir)).subscribe((t) => {
      if (t && this.texto.value !== t) this.texto.setValue(t, { emitEvent: false });
    });
    controle.statusChanges.pipe(takeUntilDestroyed(this.destruir)).subscribe(() => {
      if (controle.disabled) this.texto.disable({ emitEvent: false });
      else this.texto.enable({ emitEvent: false });
    });

    // Texto digitado que não veio de uma escolha da lista não vale como time.
    this.texto.valueChanges.pipe(takeUntilDestroyed(this.destruir)).subscribe((v) => {
      if (typeof v === 'string' && controle.value) controle.setValue(null);
    });

    this.texto.valueChanges
      .pipe(
        filter((v) => v !== NOVO),
        map((v) => (typeof v === 'string' ? v.trim() : '')),
        startWith(''),
        debounceTime(200),
        switchMap((nome) => {
          this.termo.set(nome);
          return buscarTimes(this.http, this.raiz, {
            nome: nome || undefined,
            tamanho: SUGESTOES,
          }).pipe(
            map((r) => r.body.itens),
            catchError(() => of([])),
          );
        }),
        takeUntilDestroyed(this.destruir),
      )
      .subscribe((times) => {
        this.sugestoes.set(times);
        const termo = this.termo().toLocaleLowerCase('pt-BR');
        this.existeExato.set(times.some((t) => t.nome.toLocaleLowerCase('pt-BR') === termo));
      });
  }

  protected escolher(evento: MatAutocompleteSelectedEvent): void {
    const valor = evento.option.value as TimeResposta | string;
    if (valor === NOVO) {
      const nome = this.termo();
      this.texto.setValue(nome, { emitEvent: false });
      this.sigla.setValue(siglaSugerida(nome));
      this.erroCadastro.set(null);
      this.cadastrando.set(nome);
      return;
    }
    if (typeof valor !== 'string') {
      this.cadastrando.set(null);
      this.definir(valor);
    }
  }

  protected aoSair(): void {
    this.controle().markAsTouched();
  }

  protected cadastrar(nome: string): void {
    cadastrarTime(this.http, this.raiz, {
      body: { nome, sigla: this.sigla.value.trim() },
    }).subscribe({
      next: (r) => {
        this.cadastrando.set(null);
        this.definir(r.body);
      },
      error: (e: HttpErrorResponse) =>
        this.erroCadastro.set(
          e.status === 409
            ? 'Esse time já está cadastrado: busque pelo nome.'
            : 'Não foi possível cadastrar o time.',
        ),
    });
  }

  private definir(time: TimeResposta): void {
    this.texto.setValue(time, { emitEvent: false });
    this.controle().setValue(time);
    this.controle().markAsDirty();
    this.controle().markAsTouched();
  }
}

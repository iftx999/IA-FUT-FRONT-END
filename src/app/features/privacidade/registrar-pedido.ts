import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatOptgroup, MatOption } from '@angular/material/core';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { forkJoin } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarAtletas } from '../../api/fn/elenco/listar-atletas';
import { registrarPedidoDoTitular } from '../../api/fn/privacidade/registrar-pedido-do-titular';
import { AtletaResposta, PedidoDoTitularResposta } from '../../api/models';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { MAXIMO_POR_PAGINA } from '../elenco/elenco-ativo';
import { hojeIso } from '../elenco/rotulos';
import { ROTULO_PEDIDO, TipoDePedido } from './rotulos';

/** Registro de um pedido do atleta, inclusive de quem já saiu do clube. */
@Component({
  selector: 'app-registrar-pedido',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    MatOptgroup,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="painel" [formGroup]="formulario" (ngSubmit)="registrar()" novalidate>
      <div class="painel-titulo"><h2>Registrar pedido</h2></div>
      <div class="painel-corpo campos">
        <mat-form-field>
          <mat-label>Atleta</mat-label>
          <mat-select formControlName="atletaId">
            @for (g of grupos(); track g.rotulo) {
              <mat-optgroup [label]="g.rotulo">
                @for (a of g.atletas; track a.id) {
                  <mat-option [value]="a.id">{{ a.nome }}</mat-option>
                }
              </mat-optgroup>
            }
          </mat-select>
          <mat-error>Escolha o atleta.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>O que ele pediu</mat-label>
          <mat-select formControlName="tipo">
            @for (t of tipos; track t) {
              <mat-option [value]="t">{{ rotulo[t] }}</mat-option>
            }
          </mat-select>
          <mat-error>Escolha o tipo de pedido.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Quando o pedido chegou</mat-label>
          <input matInput type="date" formControlName="recebidoEm" [max]="hoje" />
          <mat-hint>O prazo conta deste dia.</mat-hint>
          <mat-error>Informe a data, até hoje.</mat-error>
        </mat-form-field>
        <mat-form-field class="largo">
          <mat-label>{{ correcao() ? 'O que corrigir' : 'Detalhe (opcional)' }}</mat-label>
          <textarea matInput rows="2" maxlength="500" formControlName="detalhe"></textarea>
          <mat-hint>Não escreva diagnóstico nem tratamento.</mat-hint>
        </mat-form-field>
        @if (erro(); as mensagem) {
          <p class="erro" role="alert"><app-icone nome="alerta" />{{ mensagem }}</p>
        }
        <div class="acoes">
          <button mat-flat-button type="submit" [disabled]="enviando()">Registrar pedido</button>
          <button mat-button type="button" (click)="cancelado.emit()">Cancelar</button>
        </div>
      </div>
    </form>
  `,
  styles: `
    .campos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
      gap: 1rem;
      align-items: start;
    }
    .largo,
    .erro,
    .acoes {
      grid-column: 1 / -1;
      margin: 0;
    }
    .erro {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      color: var(--status-critico);
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
  `,
})
export class RegistrarPedido implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  /** Atleta já escolhido, quando a pessoa vem da ficha dele. */
  readonly atletaId = input<string>();
  readonly registrado = output<PedidoDoTitularResposta>();
  readonly cancelado = output<void>();

  protected readonly tipos: readonly TipoDePedido[] = ['ACESSO', 'CORRECAO'];
  protected readonly rotulo = ROTULO_PEDIDO;
  protected readonly hoje = hojeIso();
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly grupos = signal<{ rotulo: string; atletas: AtletaResposta[] }[]>([]);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    atletaId: ['', Validators.required],
    tipo: new FormControl<TipoDePedido>('ACESSO', {
      nonNullable: true,
      validators: Validators.required,
    }),
    recebidoEm: [this.hoje, Validators.required],
    detalhe: ['', Validators.maxLength(500)],
  });
  private readonly tipo = toSignal(this.formulario.controls.tipo.valueChanges, {
    initialValue: this.formulario.controls.tipo.value,
  });
  protected readonly correcao = computed(() => this.tipo() === 'CORRECAO');

  ngOnInit(): void {
    this.formulario.patchValue({ atletaId: this.atletaId() ?? '' });
    const buscar = (ativo: boolean) =>
      listarAtletas(this.http, this.raiz, { ativo, tamanho: MAXIMO_POR_PAGINA });
    forkJoin([buscar(true), buscar(false)]).subscribe({
      next: ([ativos, inativos]) =>
        this.grupos.set(
          [
            { rotulo: 'No elenco', atletas: ativos.body.itens },
            { rotulo: 'Inativos', atletas: inativos.body.itens },
          ].filter((g) => g.atletas.length),
        ),
      error: () => this.erro.set('Não foi possível carregar os atletas. Recarregue a página.'),
    });
  }

  protected registrar(): void {
    const { atletaId, tipo, recebidoEm, detalhe } = this.formulario.getRawValue();
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    registrarPedidoDoTitular(this.http, this.raiz, {
      atletaId,
      body: { tipo, recebidoEm, detalhe },
    }).subscribe({
      next: (r) => this.registrado.emit(r.body),
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível registrar o pedido agora.'));
      },
    });
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarLesao } from '../../api/fn/departamento-medico/atualizar-lesao';
import { atualizarTratamento } from '../../api/fn/departamento-medico/atualizar-tratamento';
import { mudarSituacaoDaLesao } from '../../api/fn/departamento-medico/mudar-situacao-da-lesao';
import { obterLesao } from '../../api/fn/departamento-medico/obter-lesao';
import { registrarTratamento } from '../../api/fn/departamento-medico/registrar-tratamento';
import { LesaoResposta, TratamentoResposta } from '../../api/models';
import { StrictHttpResponse } from '../../api/strict-http-response';
import { Icone } from '../../compartilhado/icone';
import { dataBr, hojeIso, rotuloPosicao, siglaPosicao } from '../elenco/rotulos';
import {
  SITUACOES_LESAO,
  SituacaoLesao,
  acoesDeSituacao,
  rotuloPrevisao,
  tempoDesde,
} from './rotulos';

/**
 * Detalhe da lesão (rota /departamento-medico/lesoes/:id, só MEDICO): situação, dados e
 * tratamentos. Abrir a tela registra um acesso na trilha de auditoria.
 */
@Component({
  selector: 'app-lesao-detalhe',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lesao-detalhe.html',
  styleUrl: './lesao-detalhe.scss',
})
export default class LesaoDetalhe implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Vem da rota (:id). */
  readonly id = input.required<string>();

  protected readonly situacoes = SITUACOES_LESAO;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly dataBr = dataBr;
  protected readonly tempoDesde = tempoDesde;
  protected readonly rotuloPrevisao = rotuloPrevisao;
  protected readonly hoje = hojeIso();

  protected readonly lesao = signal<LesaoResposta | null>(null);
  protected readonly naoEncontrada = signal(false);
  protected readonly salvando = signal(false);
  protected readonly acoes = computed(() => {
    const l = this.lesao();
    return l ? acoesDeSituacao(l.situacao) : [];
  });

  protected readonly dados = this.fb.group({
    tipo: ['', [Validators.required, Validators.maxLength(120)]],
    data: ['', [Validators.required]],
    previsaoRetorno: [''],
  });

  protected readonly tratamento = this.fb.group({
    protocolo: ['', [Validators.required, Validators.maxLength(500)]],
    inicio: [hojeIso(), [Validators.required]],
    fim: [''],
    responsavel: ['', [Validators.required, Validators.maxLength(120)]],
  });

  ngOnInit(): void {
    obterLesao(this.http, this.raiz, { id: this.id() }).subscribe({
      next: (r) => this.exibir(r.body),
      error: () => this.naoEncontrada.set(true),
    });
  }

  protected mudarPara(situacao: SituacaoLesao): void {
    this.executar(
      mudarSituacaoDaLesao(this.http, this.raiz, { id: this.id(), body: { situacao } }),
      situacao === 'LIBERADA' ? 'Atleta liberado.' : 'Situação atualizada.',
    );
  }

  protected salvarDados(): void {
    this.dados.controls.tipo.setValue(this.dados.controls.tipo.value.trim());
    if (this.dados.invalid) {
      this.dados.markAllAsTouched();
      return;
    }
    const f = this.dados.getRawValue();
    this.executar(
      atualizarLesao(this.http, this.raiz, {
        id: this.id(),
        body: { tipo: f.tipo, data: f.data, previsaoRetorno: f.previsaoRetorno || null },
      }),
      'Dados da lesão salvos.',
    );
  }

  protected registrarTratamento(): void {
    for (const campo of ['protocolo', 'responsavel'] as const) {
      const c = this.tratamento.controls[campo];
      c.setValue(c.value.trim());
    }
    if (this.tratamento.invalid) {
      this.tratamento.markAllAsTouched();
      return;
    }
    const f = this.tratamento.getRawValue();
    this.executar(
      registrarTratamento(this.http, this.raiz, {
        id: this.id(),
        body: { ...f, fim: f.fim || null },
      }),
      'Tratamento registrado.',
      () => this.tratamento.reset({ inicio: hojeIso() }),
    );
  }

  protected encerrar(t: TratamentoResposta): void {
    this.executar(
      atualizarTratamento(this.http, this.raiz, {
        id: t.id,
        body: {
          protocolo: t.protocolo,
          inicio: t.inicio,
          fim: hojeIso() < t.inicio ? t.inicio : hojeIso(),
          responsavel: t.responsavel,
        },
      }),
      'Tratamento encerrado.',
    );
  }

  private executar(
    requisicao: Observable<StrictHttpResponse<LesaoResposta>>,
    sucesso: string,
    depois?: () => void,
  ): void {
    this.salvando.set(true);
    requisicao.subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.avisos.open(sucesso, 'Fechar', { duration: 4000 });
        this.exibir(r.body);
        depois?.();
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.avisos.open(
          e.status === 400 && detalhe
            ? `Não foi possível salvar: ${detalhe}.`
            : 'Não foi possível salvar. Tente de novo.',
          'Fechar',
          { duration: 6000 },
        );
      },
    });
  }

  private exibir(l: LesaoResposta): void {
    this.lesao.set(l);
    this.dados.reset({ tipo: l.tipo, data: l.data, previsaoRetorno: l.previsaoRetorno ?? '' });
  }
}

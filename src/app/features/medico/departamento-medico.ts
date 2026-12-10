import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { listarLesoes } from '../../api/fn/departamento-medico/listar-lesoes';
import { registrarLesao } from '../../api/fn/departamento-medico/registrar-lesao';
import { AtletaResposta, LesaoResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ElencoAtivo } from '../elenco/elenco-ativo';
import { dataBr, hojeIso, siglaPosicao } from '../elenco/rotulos';
import { SITUACOES_LESAO, rotuloPrevisao, tempoDesde } from './rotulos';

type Visao = 'ABERTAS' | 'LIBERADAS';

/**
 * Departamento médico (rota /departamento-medico, só MEDICO): lesões em aberto ou liberadas e
 * registro de lesão. O dado clínico fica só em memória (signals), nunca em armazenamento do navegador,
 * e cada carga da lista gera auditoria no back.
 */
@Component({
  selector: 'app-departamento-medico',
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
    MatSelect,
    MatOption,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './departamento-medico.html',
  styleUrl: './departamento-medico.scss',
})
export default class DepartamentoMedico implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly elencoAtivo = inject(ElencoAtivo);

  protected readonly situacoes = SITUACOES_LESAO;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly dataBr = dataBr;
  protected readonly tempoDesde = tempoDesde;
  protected readonly rotuloPrevisao = rotuloPrevisao;
  protected readonly hoje = hojeIso();

  protected readonly visao = signal<Visao>('ABERTAS');
  protected readonly lesoes = signal<LesaoResposta[] | null>(null);
  protected readonly total = signal(0);
  protected readonly atletas = signal<AtletaResposta[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly contagem = computed(() => {
    const lista = this.visao() === 'ABERTAS' ? (this.lesoes() ?? []) : [];
    return {
      ativas: lista.filter((l) => l.situacao === 'ATIVA').length,
      emRetorno: lista.filter((l) => l.situacao === 'EM_RETORNO').length,
      semPrevisao: lista.filter((l) => !l.previsaoRetorno).length,
    };
  });

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    atletaId: ['', [Validators.required]],
    tipo: ['', [Validators.required, Validators.maxLength(120)]],
    data: [hojeIso(), [Validators.required]],
    previsaoRetorno: [''],
  });

  ngOnInit(): void {
    this.carregar();
    this.elencoAtivo.carregar().subscribe({ next: (p) => this.atletas.set(p.itens) });
  }

  protected mudarVisao(visao: Visao): void {
    this.visao.set(visao);
    this.carregar();
  }

  protected registrar(): void {
    this.formulario.controls.tipo.setValue(this.formulario.controls.tipo.value.trim());
    const f = this.formulario.getRawValue();
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    if (f.previsaoRetorno && f.previsaoRetorno < f.data) {
      this.erro.set('A previsão de retorno não pode ser anterior à data da lesão.');
      return;
    }
    this.salvando.set(true);
    this.erro.set(null);
    registrarLesao(this.http, this.raiz, {
      atletaId: f.atletaId,
      body: { tipo: f.tipo, data: f.data, previsaoRetorno: f.previsaoRetorno || null },
    }).subscribe({
      next: (r) => {
        this.salvando.set(false);
        void this.router.navigate(['/departamento-medico/lesoes', r.body.id]);
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          e.status === 400 && detalhe
            ? `Não foi possível registrar: ${detalhe}.`
            : 'Não foi possível registrar a lesão. Tente de novo.',
        );
      },
    });
  }

  private carregar(): void {
    this.lesoes.set(null);
    const situacao = this.visao() === 'ABERTAS' ? undefined : ['LIBERADA' as const];
    listarLesoes(this.http, this.raiz, { situacao, tamanho: 100 }).subscribe({
      next: (r) => {
        this.lesoes.set(r.body.itens);
        this.total.set(r.body.totalItens);
      },
      error: () => this.lesoes.set([]),
    });
  }
}

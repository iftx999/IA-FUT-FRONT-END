import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { atualizarAtleta } from '../../api/fn/elenco/atualizar-atleta';
import { cadastrarAtleta } from '../../api/fn/elenco/cadastrar-atleta';
import { inativarAtleta } from '../../api/fn/elenco/inativar-atleta';
import { obterAtleta } from '../../api/fn/elenco/obter-atleta';
import { reativarAtleta } from '../../api/fn/elenco/reativar-atleta';
import { AtletaResposta } from '../../api/models';
import { StrictHttpResponse } from '../../api/strict-http-response';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';
import { HistoricoCartoes } from '../disciplina/historico-cartoes';
import { ContratoAtleta } from './contrato-atleta';
import { POSICOES, Posicao, dataBr, hojeIso, idade, rotuloPosicao, siglaPosicao } from './rotulos';
import { SeloStatus } from './selo-status';

/**
 * Detalhe do atleta (rota /elenco/:id) e cadastro (rota /elenco/novo, sem id).
 * GESTOR edita e vê o contrato; os demais perfis só leem os dados básicos e o status.
 */
@Component({
  selector: 'app-atleta-detalhe',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    Icone,
    SeloStatus,
    ContratoAtleta,
    HistoricoCartoes,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './atleta-detalhe.html',
  styleUrl: './atleta-detalhe.scss',
})
export default class AtletaDetalhe implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  protected readonly podeEditar = inject(Sessao).temPerfil(['GESTOR']);
  protected readonly podeVerDados = inject(Sessao).temPerfil(['GESTOR', 'MEDICO']);

  /** Vem da rota (:id). Ausente no cadastro. */
  readonly id = input<string>();

  protected readonly posicoes = POSICOES;
  protected readonly rotuloPosicao = rotuloPosicao;
  protected readonly siglaPosicao = siglaPosicao;
  protected readonly idade = idade;
  protected readonly dataBr = dataBr;
  protected readonly hoje = hojeIso();
  protected readonly atleta = signal<AtletaResposta | null>(null);
  protected readonly naoEncontrado = signal(false);
  protected readonly salvando = signal(false);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    posicao: ['' as Posicao | '', [Validators.required]],
    dataNascimento: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const id = this.id();
    if (!this.podeEditar) {
      this.formulario.disable();
    }
    if (id) {
      obterAtleta(this.http, this.raiz, { id }).subscribe({
        next: (r) => this.exibir(r.body),
        error: () => this.naoEncontrado.set(true),
      });
    }
  }

  protected salvar(): void {
    this.formulario.controls.nome.setValue(this.formulario.controls.nome.value.trim());
    const f = this.formulario.getRawValue();
    if (this.formulario.invalid || f.posicao === '') {
      this.formulario.markAllAsTouched();
      return;
    }
    const body = { nome: f.nome, posicao: f.posicao, dataNascimento: f.dataNascimento };
    const id = this.id();
    const requisicao = id
      ? atualizarAtleta(this.http, this.raiz, { id, body })
      : cadastrarAtleta(this.http, this.raiz, { body });
    this.executar(requisicao, id ? 'Dados do atleta salvos.' : 'Atleta cadastrado.', !id);
  }

  protected alternarAtivo(atleta: AtletaResposta): void {
    const params = { id: atleta.id };
    this.executar(
      atleta.ativo
        ? inativarAtleta(this.http, this.raiz, params)
        : reativarAtleta(this.http, this.raiz, params),
      atleta.ativo ? 'Atleta inativado.' : 'Atleta reativado.',
      false,
    );
  }

  private executar(
    requisicao: Observable<StrictHttpResponse<AtletaResposta>>,
    sucesso: string,
    abrirDepois: boolean,
  ): void {
    this.salvando.set(true);
    requisicao.subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.avisos.open(sucesso, 'Fechar', { duration: 4000 });
        if (abrirDepois) {
          void this.router.navigate(['/elenco', r.body.id]);
        } else {
          this.exibir(r.body);
        }
      },
      error: () => {
        this.salvando.set(false);
        this.avisos.open('Não foi possível salvar. Confira os dados e tente de novo.', 'Fechar', {
          duration: 6000,
        });
      },
    });
  }

  private exibir(atleta: AtletaResposta): void {
    this.atleta.set(atleta);
    this.formulario.reset({
      nome: atleta.nome,
      posicao: atleta.posicao,
      dataNascimento: atleta.dataNascimento,
    });
  }
}

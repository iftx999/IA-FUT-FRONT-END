import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Observable, switchMap } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { ativarDuasEtapas } from '../../api/fn/autenticacao/ativar-duas-etapas';
import { desativarDuasEtapas } from '../../api/fn/autenticacao/desativar-duas-etapas';
import { iniciarDuasEtapas } from '../../api/fn/autenticacao/iniciar-duas-etapas';
import { obterDuasEtapas } from '../../api/fn/autenticacao/obter-duas-etapas';
import { renovarCodigosDeRecuperacao } from '../../api/fn/autenticacao/renovar-codigos-de-recuperacao';
import { DuasEtapasResposta, InicioDasDuasEtapasResposta } from '../../api/models';
import { CampoDeSenha } from '../../compartilhado/campo-de-senha';
import { mensagemDoErro } from '../../compartilhado/erro-da-api';
import { Icone } from '../../compartilhado/icone';
import { QrCode } from '../../compartilhado/qr-code';
import { Sessao } from '../../core/auth/sessao';

type Passo = 'situacao' | 'senha' | 'aplicativo' | 'codigos' | 'novos-codigos' | 'desativar';

/**
 * Verificação em duas etapas da própria pessoa (T041). Chave e códigos de recuperação aparecem uma vez e
 * ficam só em memória.
 */
@Component({
  selector: 'app-duas-etapas',
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatInput,
    CampoDeSenha,
    Icone,
    QrCode,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duas-etapas.html',
  styleUrl: './duas-etapas.scss',
})
export class DuasEtapas implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly sessao = inject(Sessao);

  /** A pessoa ativou e disse que guardou os códigos. */
  readonly concluida = output<void>();

  protected readonly estado = signal<DuasEtapasResposta | null>(null);
  protected readonly passo = signal<Passo>('situacao');
  protected readonly inicio = signal<InicioDasDuasEtapasResposta | null>(null);
  protected readonly codigos = signal<readonly string[]>([]);
  protected readonly enviando = signal(false);
  protected readonly copiado = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly ativa = computed(() => !!this.estado()?.ativadoEm);
  /** Em grupos de 4, como os aplicativos mostram. */
  protected readonly chave = computed(
    () =>
      this.inicio()
        ?.segredo.match(/.{1,4}/g)
        ?.join(' ') ?? '',
  );

  private readonly formularios = inject(NonNullableFormBuilder);
  protected readonly formularioDaSenha = this.formularios.group({
    senha: ['', Validators.required],
  });
  protected readonly formularioDoCodigo = this.formularios.group({
    codigo: ['', [Validators.required, Validators.maxLength(20)]],
  });

  ngOnInit(): void {
    this.carregar();
  }

  protected ir(passo: Passo): void {
    this.erro.set(null);
    this.copiado.set(false);
    this.formularioDaSenha.reset();
    this.formularioDoCodigo.reset();
    this.passo.set(passo);
  }

  protected iniciar(): void {
    if (this.formularioDaSenha.invalid) {
      this.formularioDaSenha.markAllAsTouched();
      return;
    }
    this.enviar(
      iniciarDuasEtapas(this.http, this.raiz, { body: this.formularioDaSenha.getRawValue() }),
      (r) => {
        this.inicio.set(r.body);
        this.ir('aplicativo');
      },
    );
  }

  protected confirmar(): void {
    if (this.formularioDoCodigo.invalid) {
      this.formularioDoCodigo.markAllAsTouched();
      return;
    }
    const body = this.formularioDoCodigo.getRawValue();
    switch (this.passo()) {
      case 'aplicativo':
        this.enviar(
          ativarDuasEtapas(this.http, this.raiz, { body }).pipe(
            switchMap(({ body: ativada }) => {
              // Antes de trocar a sessão: se recarregar o usuário falhar, os códigos não se perdem.
              this.mostrarCodigos(ativada.codigos);
              return this.sessao.adotar(ativada.sessao.tokenAcesso);
            }),
          ),
          () => this.carregar(),
        );
        break;
      case 'novos-codigos':
        this.enviar(renovarCodigosDeRecuperacao(this.http, this.raiz, { body }), (r) => {
          this.mostrarCodigos(r.body.codigos);
          this.carregar();
        });
        break;
      case 'desativar':
        this.enviar(desativarDuasEtapas(this.http, this.raiz, { body }), () => {
          this.ir('situacao');
          this.carregar();
        });
        break;
    }
  }

  protected copiar(): void {
    void navigator.clipboard
      .writeText(this.codigos().join('\n'))
      .then(() => this.copiado.set(true))
      .catch(() => this.erro.set('Não foi possível copiar. Anote os códigos.'));
  }

  protected guardei(): void {
    this.codigos.set([]);
    this.ir('situacao');
    this.concluida.emit();
  }

  private mostrarCodigos(codigos: readonly string[]): void {
    this.inicio.set(null);
    this.codigos.set(codigos);
    this.ir('codigos');
  }

  private carregar(): void {
    obterDuasEtapas(this.http, this.raiz).subscribe({
      next: (r) => this.estado.set(r.body),
      error: () => this.erro.set('Não foi possível carregar a verificação. Recarregue a página.'),
    });
  }

  private enviar<T>(acao: Observable<T>, deuCerto: (resposta: T) => void): void {
    this.enviando.set(true);
    this.erro.set(null);
    acao.subscribe({
      next: (resposta) => {
        this.enviando.set(false);
        deuCerto(resposta);
      },
      error: (falha: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDoErro(falha, 'Não foi possível continuar agora. Tente novamente.'));
      },
    });
  }
}

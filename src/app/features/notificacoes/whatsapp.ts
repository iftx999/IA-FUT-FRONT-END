import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { ApiConfiguration } from '../../api/api-configuration';
import { confirmarWhatsapp } from '../../api/fn/alertas/confirmar-whatsapp';
import { obterUsoDoWhatsapp } from '../../api/fn/alertas/obter-uso-do-whatsapp';
import { obterWhatsapp } from '../../api/fn/alertas/obter-whatsapp';
import { pedirWhatsapp } from '../../api/fn/alertas/pedir-whatsapp';
import { sairDoWhatsapp } from '../../api/fn/alertas/sair-do-whatsapp';
import { UsoDoWhatsappResposta, WhatsappResposta } from '../../api/models';
import { StrictHttpResponse } from '../../api/strict-http-response';
import { Icone } from '../../compartilhado/icone';
import { Sessao } from '../../core/auth/sessao';

/**
 * WhatsApp do próprio usuário (T031): autorização com o termo, confirmação do número por código e saída a
 * qualquer momento. O gestor também vê o uso do clube no dia. O número digitado some da tela ao confirmar.
 */
@Component({
  selector: 'app-whatsapp',
  imports: [FormsModule, Icone, MatButton, MatCheckbox, MatFormField, MatHint, MatInput, MatLabel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './whatsapp.html',
  styleUrl: './whatsapp.scss',
})
export class Whatsapp implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);
  private readonly gestor = inject(Sessao).temPerfil(['GESTOR']);

  /** Se o usuário está no canal: a tela libera a coluna do WhatsApp. */
  readonly ligado = output<boolean>();

  protected readonly situacao = signal<WhatsappResposta | null>(null);
  protected readonly uso = signal<UsoDoWhatsappResposta | null>(null);
  protected readonly telefone = signal('');
  protected readonly aceito = signal(false);
  protected readonly codigo = signal('');
  /** Quem já está no canal e quer mudar de número. */
  protected readonly trocando = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly erro = signal<string | null>(null);

  ngOnInit(): void {
    obterWhatsapp(this.http, this.raiz).subscribe({
      next: (r) => this.aplicar(r.body),
      error: () => this.erro.set('Não foi possível carregar o WhatsApp.'),
    });
    if (this.gestor) {
      obterUsoDoWhatsapp(this.http, this.raiz).subscribe({
        next: (r) => this.uso.set(r.body),
        error: () => this.uso.set(null),
      });
    }
  }

  protected pedir(): void {
    const s = this.situacao();
    if (!s || !this.aceito()) return;
    this.chamar(
      pedirWhatsapp(this.http, this.raiz, {
        body: { telefone: this.telefone(), aceito: true, termoVersao: s.termoVersao },
      }),
      'Código enviado.',
      () => this.codigo.set(''),
    );
  }

  protected confirmar(): void {
    this.chamar(
      confirmarWhatsapp(this.http, this.raiz, { body: { codigo: this.codigo().trim() } }),
      'WhatsApp ligado. Escolha abaixo os alertas e salve.',
      () => {
        this.trocando.set(false);
        this.telefone.set('');
        this.codigo.set('');
        this.aceito.set(false);
      },
    );
  }

  protected sair(): void {
    this.chamar(sairDoWhatsapp(this.http, this.raiz), 'Você saiu do WhatsApp.', () =>
      this.trocando.set(false),
    );
  }

  /** Volta ao número atual ou ao começo do pedido. O código mandado vence sozinho. */
  protected outroNumero(): void {
    this.situacao.update((s) => s && { ...s, aguardandoCodigo: null });
    this.erro.set(null);
  }

  protected desde(iso: string): string {
    return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }

  private chamar(
    chamada: Observable<StrictHttpResponse<WhatsappResposta>>,
    aviso: string,
    depois: () => void,
  ): void {
    this.ocupado.set(true);
    this.erro.set(null);
    chamada.subscribe({
      next: (r) => {
        this.ocupado.set(false);
        depois();
        this.aplicar(r.body);
        this.avisos.open(aviso, undefined, { duration: 4000 });
      },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(false);
        const detalhe = (e.error as { detail?: string } | null)?.detail;
        this.erro.set(
          [400, 409, 502].includes(e.status) && detalhe
            ? detalhe
            : 'Não foi possível concluir. Tente de novo em instantes.',
        );
      },
    });
  }

  private aplicar(s: WhatsappResposta): void {
    this.situacao.set(s);
    this.ligado.emit(s.disponivel && !!s.telefone);
  }
}

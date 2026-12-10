import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterPreferenciasDeNotificacao } from '../../api/fn/alertas/obter-preferencias-de-notificacao';
import { salvarPreferenciasDeNotificacao } from '../../api/fn/alertas/salvar-preferencias-de-notificacao';
import { PreferenciaDeTipoResposta, PreferenciasResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { ROTULO_PRIORIDADE } from './rotulos';
import { Whatsapp } from './whatsapp';

/** Canais (painel, e-mail e WhatsApp) por tipo de alerta e horário silencioso do próprio usuário. */
@Component({
  selector: 'app-preferencias-de-notificacao',
  imports: [
    FormsModule,
    MatButton,
    MatCheckbox,
    MatFormField,
    MatLabel,
    MatInput,
    MatSlideToggle,
    RouterLink,
    Icone,
    Whatsapp,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './preferencias.html',
  styleUrl: './preferencias.scss',
})
export default class Preferencias implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly avisos = inject(MatSnackBar);

  protected readonly tipos = signal<PreferenciaDeTipoResposta[] | null>(null);
  protected readonly emailDisponivel = signal(true);
  /** O usuário autorizou e confirmou o número (T031). */
  protected readonly whatsappLigado = signal(false);
  protected readonly silencio = signal(false);
  protected readonly inicio = signal('22:00');
  protected readonly fim = signal('07:00');
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly rotuloPrioridade = ROTULO_PRIORIDADE;

  ngOnInit(): void {
    obterPreferenciasDeNotificacao(this.http, this.raiz).subscribe({
      next: (r) => this.aplicar(r.body),
      error: () => this.erro.set('Não foi possível carregar as preferências.'),
    });
  }

  protected mudar(
    tipo: PreferenciaDeTipoResposta,
    canal: 'painel' | 'email' | 'whatsapp',
    valor: boolean,
  ): void {
    this.tipos.update((lista) =>
      (lista ?? []).map((t) => (t.tipo === tipo.tipo ? { ...t, [canal]: valor } : t)),
    );
  }

  protected salvar(): void {
    if (this.silencio() && this.inicio() === this.fim()) {
      this.erro.set('O horário silencioso precisa ter início e fim diferentes.');
      return;
    }
    this.erro.set(null);
    this.salvando.set(true);
    salvarPreferenciasDeNotificacao(this.http, this.raiz, {
      body: {
        tipos: (this.tipos() ?? []).map(({ tipo, painel, email, whatsapp }) => ({
          tipo,
          painel,
          email,
          whatsapp,
        })),
        silencioInicio: this.silencio() ? this.inicio() : null,
        silencioFim: this.silencio() ? this.fim() : null,
      },
    }).subscribe({
      next: (r) => {
        this.aplicar(r.body);
        this.salvando.set(false);
        this.avisos.open('Preferências salvas.', undefined, { duration: 3000 });
      },
      error: () => {
        this.salvando.set(false);
        this.erro.set('Não foi possível salvar. Confira o horário e tente de novo.');
      },
    });
  }

  private aplicar(p: PreferenciasResposta): void {
    this.tipos.set(p.tipos);
    this.emailDisponivel.set(p.emailDisponivel);
    this.silencio.set(!!p.silencioInicio);
    if (p.silencioInicio) this.inicio.set(p.silencioInicio.slice(0, 5));
    if (p.silencioFim) this.fim.set(p.silencioFim.slice(0, 5));
  }
}

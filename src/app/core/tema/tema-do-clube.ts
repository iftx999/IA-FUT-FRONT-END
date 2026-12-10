import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterEscudoDoClube } from '../../api/fn/clube/obter-escudo-do-clube';
import { ClubeResposta } from '../../api/models';
import { calcularTema, variaveisDoTema } from './cores';

/**
 * Aplica o tema do clube logado: escreve as variáveis de cor na raiz da página (sem recompilar o
 * front) e carrega o escudo. Sem cores cadastradas fica a identidade padrão. As variáveis de status
 * nunca são tocadas (ver {@link variaveisDoTema}).
 */
@Injectable({ providedIn: 'root' })
export class TemaDoClube {
  private readonly documento = inject(DOCUMENT);
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  /** URL local (blob) do escudo, ou null sem escudo. */
  readonly escudo = signal<string | null>(null);
  private aplicadas: string[] = [];
  private escudoCarregado: string | null = null;

  aplicar(
    clube: Pick<ClubeResposta, 'corPrimaria' | 'corSecundaria' | 'escudoAtualizadoEm'>,
  ): void {
    this.aplicarCores(clube.corPrimaria, clube.corSecundaria);
    this.carregarEscudo(clube.escudoAtualizadoEm);
  }

  aplicarCores(primaria: string | null, secundaria: string | null): void {
    const raiz = this.documento.documentElement;
    this.aplicadas.forEach((nome) => raiz.style.removeProperty(nome));
    this.aplicadas = [];
    if (!primaria) return;
    for (const [nome, valor] of Object.entries(
      variaveisDoTema(calcularTema(primaria, secundaria)),
    )) {
      raiz.style.setProperty(nome, valor);
      this.aplicadas.push(nome);
    }
  }

  /** Volta à identidade padrão (ao sair). */
  limpar(): void {
    this.aplicarCores(null, null);
    this.trocarEscudo(null);
    this.escudoCarregado = null;
  }

  private carregarEscudo(versao: string | null): void {
    if (versao === this.escudoCarregado) return;
    this.escudoCarregado = versao;
    if (!versao) {
      this.trocarEscudo(null);
      return;
    }
    obterEscudoDoClube(this.http, this.raiz).subscribe({
      next: (r) => this.trocarEscudo(URL.createObjectURL(r.body)),
      error: () => this.trocarEscudo(null),
    });
  }

  private trocarEscudo(url: string | null): void {
    const anterior = this.escudo();
    if (anterior) URL.revokeObjectURL(anterior);
    this.escudo.set(url);
  }
}

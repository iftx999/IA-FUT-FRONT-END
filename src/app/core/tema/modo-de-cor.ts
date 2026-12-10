import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Modo = 'sistema' | 'claro' | 'escuro';

const CHAVE = 'gf.modo';
export const ROTULO_DO_MODO: Record<Modo, string> = {
  sistema: 'Igual ao sistema',
  claro: 'Claro',
  escuro: 'Escuro',
};

/**
 * Modo claro ou escuro, escolhido pelo usuário ou seguindo o sistema. Guardado no navegador (é só
 * preferência visual). Liga a classe `tema-escuro` na raiz, que troca `color-scheme` e as cores base.
 */
@Injectable({ providedIn: 'root' })
export class ModoDeCor {
  private readonly documento = inject(DOCUMENT);
  private readonly midia = this.documento.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly sistemaEscuro = signal(this.midia?.matches ?? false);

  readonly modo = signal<Modo>(this.lerPreferencia());
  readonly escuro = computed(() =>
    this.modo() === 'sistema' ? this.sistemaEscuro() : this.modo() === 'escuro',
  );

  constructor() {
    this.midia?.addEventListener?.('change', (e) => {
      this.sistemaEscuro.set(e.matches);
      this.aplicar();
    });
    this.aplicar();
  }

  escolher(modo: Modo): void {
    this.modo.set(modo);
    try {
      this.documento.defaultView?.localStorage.setItem(CHAVE, modo);
    } catch {
      // Sem armazenamento (navegação privada): vale só nesta aba.
    }
    this.aplicar();
  }

  /** Claro → escuro → igual ao sistema. */
  alternar(): void {
    const ordem: Modo[] = ['claro', 'escuro', 'sistema'];
    this.escolher(ordem[(ordem.indexOf(this.modo()) + 1) % ordem.length]);
  }

  private aplicar(): void {
    this.documento.documentElement.classList.toggle('tema-escuro', this.escuro());
  }

  private lerPreferencia(): Modo {
    try {
      const salvo = this.documento.defaultView?.localStorage.getItem(CHAVE);
      return salvo === 'claro' || salvo === 'escuro' || salvo === 'sistema' ? salvo : 'sistema';
    } catch {
      return 'sistema';
    }
  }
}

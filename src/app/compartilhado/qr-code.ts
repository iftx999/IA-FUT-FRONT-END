import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import qrcode from 'qrcode-generator';

/** Borda clara que os leitores exigem, em módulos. */
const MARGEM = 4;

/** QR code desenhado aqui mesmo: o conteúdo pode ser secreto e não vai para serviço externo. */
@Component({
  selector: 'app-qr-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      role="img"
      [attr.aria-label]="rotulo()"
      [attr.viewBox]="desenho().quadro"
      shape-rendering="crispEdges"
    >
      <path [attr.d]="desenho().caminho" />
    </svg>
  `,
  // Preto no branco também no modo escuro: invertido, muitos aplicativos não leem.
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      background: #fff;
      border-radius: 0.75rem;
    }
    path {
      fill: #000;
    }
  `,
})
export class QrCode {
  readonly conteudo = input.required<string>();
  readonly rotulo = input.required<string>();

  protected readonly desenho = computed(() => {
    const codigo = qrcode(0, 'M');
    codigo.addData(this.conteudo());
    codigo.make();
    const lado = codigo.getModuleCount();
    let caminho = '';
    for (let linha = 0; linha < lado; linha++) {
      for (let coluna = 0; coluna < lado; coluna++) {
        if (codigo.isDark(linha, coluna)) {
          caminho += `M${coluna + MARGEM} ${linha + MARGEM}h1v1h-1z`;
        }
      }
    }
    const total = lado + 2 * MARGEM;
    return { caminho, quadro: `0 0 ${total} ${total}` };
  });
}

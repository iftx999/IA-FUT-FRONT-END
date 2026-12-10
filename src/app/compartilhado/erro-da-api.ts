import { HttpErrorResponse } from '@angular/common/http';

/** Situações em que o back-end manda uma mensagem escrita para a pessoa (Problem Details). */
const COM_MENSAGEM: readonly number[] = [400, 409, 410, 429, 503];

/** Mensagem do back-end quando ela explica a recusa; senão, o texto padrão da tela. */
export function mensagemDoErro(falha: unknown, padrao: string): string {
  if (!(falha instanceof HttpErrorResponse) || !COM_MENSAGEM.includes(falha.status)) return padrao;
  return problema(falha.error)?.detail ?? padrao;
}

/** Em endpoint sem corpo de sucesso, o cliente gerado lê a resposta como texto, inclusive a de erro. */
function problema(corpo: unknown): { detail?: string } | null {
  if (typeof corpo !== 'string') return corpo as { detail?: string } | null;
  try {
    return JSON.parse(corpo) as { detail?: string };
  } catch {
    return null;
  }
}

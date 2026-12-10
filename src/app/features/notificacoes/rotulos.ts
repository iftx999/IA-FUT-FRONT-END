import { NotificacaoResposta } from '../../api/models';
import { Perfil } from '../../core/auth/perfis';

export type Prioridade = NotificacaoResposta['prioridade'];

export const ROTULO_PRIORIDADE: Record<Prioridade, string> = {
  CRITICO: 'Crítico',
  ATENCAO: 'Atenção',
  INFORMATIVO: 'Informativo',
};

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" ou a data. */
export function quando(iso: string, agora = new Date()): string {
  const minutos = Math.floor((agora.getTime() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}

/** Quem abre a página de carga do atleta (mesmos perfis da rota /carga). */
const VEEM_CARGA: readonly Perfil[] = ['GESTOR', 'PREPARACAO_FISICA', 'COMISSAO_TECNICA'];

/**
 * Para onde a notificação leva (URL do app): o link do alerta, quando há (relatório do adversário);
 * fadiga abre a carga do atleta (para quem pode vê-la); os outros alertas de atleta, a ficha. Falha de
 * coleta e conflito de fontes ficam na lista. Só aceita caminho interno do app.
 */
export function destino(n: NotificacaoResposta, perfil: Perfil | null = null): string {
  if (n.link && n.link.startsWith('/') && !n.link.startsWith('//')) return n.link;
  if (!n.atletaId) return '/notificacoes';
  if (n.tipo === 'FADIGA' && perfil && VEEM_CARGA.includes(perfil)) {
    return `/carga/atletas/${n.atletaId}`;
  }
  return `/elenco/${n.atletaId}`;
}

export interface Grupo {
  readonly chave: string;
  readonly titulo: string;
  readonly itens: NotificacaoResposta[];
}

/** Agrupa por dia (Hoje, Ontem, data), mantendo a ordem da API (mais recente primeiro). */
export function agruparPorDia(lista: readonly NotificacaoResposta[], agora = new Date()): Grupo[] {
  const dia = (d: Date) =>
    d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  const hoje = dia(agora);
  const ontem = dia(new Date(agora.getTime() - 86_400_000));
  const grupos: Grupo[] = [];
  for (const n of lista) {
    const chave = dia(new Date(n.criadaEm));
    let grupo = grupos.find((g) => g.chave === chave);
    if (!grupo) {
      grupo = {
        chave,
        titulo: chave === hoje ? 'Hoje' : chave === ontem ? 'Ontem' : chave,
        itens: [],
      };
      grupos.push(grupo);
    }
    grupo.itens.push(n);
  }
  return grupos;
}

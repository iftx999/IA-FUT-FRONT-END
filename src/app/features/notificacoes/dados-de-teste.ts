import { NotificacaoResposta } from '../../api/models';

export function notificacao(parcial: Partial<NotificacaoResposta> = {}): NotificacaoResposta {
  return {
    id: 'n1',
    tipo: 'PENDURADO',
    prioridade: 'ATENCAO',
    titulo: 'João Pedro está pendurado',
    mensagem: 'Mais um amarelo em Série A e cumpre suspensão.',
    link: null,
    atletaId: 'a1',
    criadaEm: new Date().toISOString(),
    lidaEm: null,
    ...parcial,
  };
}

export function pagina<T>(itens: T[]) {
  return { itens, pagina: 0, tamanho: 50, totalItens: itens.length, totalPaginas: 1 };
}

import { EventoDeUsuarioResposta, UsuarioDoClubeResposta } from '../../api/models';
import { ROTULO_PERFIL } from '../../core/auth/perfis';
import { FUSO } from '../calendario/datas';

const QUANDO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function dataEHora(iso: string): string {
  return QUANDO.format(new Date(iso));
}

/** Situação como aparece na lista. Convite vencido precisa de reenvio. */
export function situacaoDe(u: UsuarioDoClubeResposta, agora = Date.now()): string | null {
  if (u.situacao === 'ATIVO') return null;
  if (u.situacao === 'INATIVO') return 'Sem acesso';
  const venceu = u.conviteVenceEm === null || new Date(u.conviteVenceEm).getTime() <= agora;
  return venceu ? 'Convite vencido' : 'Convite enviado';
}

const ACOES: Record<EventoDeUsuarioResposta['tipo'], string> = {
  CONVIDADO: 'Convidado',
  CONVITE_REENVIADO: 'Convite reenviado',
  CONVITE_ACEITO: 'Aceitou o convite',
  NOME_ALTERADO: 'Nome corrigido',
  PERFIL_ALTERADO: 'Perfil alterado',
  DESATIVADO: 'Acesso encerrado',
  REATIVADO: 'Acesso devolvido',
  SENHA_TROCADA: 'Trocou a própria senha',
  SENHA_RECUPERADA: 'Recuperou a senha por e-mail',
  DUAS_ETAPAS_ATIVADAS: 'Ativou a verificação em duas etapas',
  DUAS_ETAPAS_DESATIVADAS: 'Desativou a verificação em duas etapas',
  DUAS_ETAPAS_REMOVIDAS: 'Verificação em duas etapas removida',
  CODIGOS_DE_RECUPERACAO_NOVOS: 'Gerou códigos de recuperação novos',
  CODIGO_DE_RECUPERACAO_USADO: 'Usou um código de recuperação',
};

export function descricaoDo(evento: EventoDeUsuarioResposta): string {
  const { tipo, perfilAntes, perfilDepois } = evento;
  if (tipo === 'PERFIL_ALTERADO' && perfilAntes && perfilDepois) {
    return `Perfil: de ${ROTULO_PERFIL[perfilAntes]} para ${ROTULO_PERFIL[perfilDepois]}`;
  }
  if (tipo === 'CONVIDADO' && perfilDepois) {
    return `Convite como ${ROTULO_PERFIL[perfilDepois]}`;
  }
  return ACOES[tipo];
}

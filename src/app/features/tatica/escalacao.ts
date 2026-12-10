import { EscalacaoResposta, Seta } from '../../api/models';
import { Fadiga } from '../fadiga/rotulos';
import { Perfil } from '../../core/auth/perfis';
import { StatusAtleta } from '../elenco/rotulos';
import { Posicoes } from './desenho';

export const EDITORES_DA_ESCALACAO: readonly Perfil[] = ['GESTOR', 'COMISSAO_TECNICA'];
export const TITULARES = 11;

/** Escalação em edição: um atleta (ou vazio) por vaga, o banco na ordem e o que foi desenhado. */
export interface EstadoDaEscalacao {
  readonly titulares: readonly (string | null)[];
  readonly reservas: readonly string[];
  /** Vagas fora do lugar da formação. É da vaga: quem entra nela herda a posição. */
  readonly posicoes: Posicoes;
  readonly setas: readonly Seta[];
}

export const VAZIA: EstadoDaEscalacao = {
  titulares: Array<string | null>(TITULARES).fill(null),
  reservas: [],
  posicoes: {},
  setas: [],
};

export type Versao = EscalacaoResposta['versao'];

/** Uma versão da escalação em edição, com a formação dela. */
export interface Rascunho {
  readonly formacao: string | null;
  readonly estado: EstadoDaEscalacao;
  /** Tem mudança ainda não gravada. */
  readonly alterada: boolean;
}

export const RASCUNHO_VAZIO: Rascunho = { formacao: null, estado: VAZIA, alterada: false };

export function rascunhoDe(salva: EscalacaoResposta | undefined): Rascunho {
  if (!salva) return RASCUNHO_VAZIO;
  return {
    formacao: salva.formacao,
    estado: {
      titulares: salva.titulares.map((a) => a.id),
      reservas: salva.reservas.map((a) => a.id),
      posicoes: Object.fromEntries(salva.posicoes.map((p) => [p.vaga, { x: p.x, y: p.y }])),
      setas: salva.setas,
    },
    alterada: false,
  };
}

/** Onde soltar um atleta: uma vaga do campo, o banco (numa posição) ou de volta ao elenco. */
export type Destino =
  | { readonly tipo: 'vaga'; readonly vaga: number }
  | { readonly tipo: 'reservas'; readonly indice?: number }
  | { readonly tipo: 'elenco' };

function sem(estado: EstadoDaEscalacao, atletaId: string): EstadoDaEscalacao {
  return {
    ...estado,
    titulares: estado.titulares.map((t) => (t === atletaId ? null : t)),
    reservas: estado.reservas.filter((r) => r !== atletaId),
  };
}

/**
 * Move o atleta para o destino. Na vaga ocupada, quem estava lá troca de lugar com quem chega:
 * vai para a vaga de origem, para o lugar dele no banco ou volta ao elenco.
 */
export function mover(
  estado: EstadoDaEscalacao,
  atletaId: string,
  destino: Destino,
): EstadoDaEscalacao {
  if (destino.tipo === 'elenco') {
    return sem(estado, atletaId);
  }
  if (destino.tipo === 'reservas') {
    const base = sem(estado, atletaId);
    const reservas = [...base.reservas];
    const indice = Math.min(destino.indice ?? reservas.length, reservas.length);
    reservas.splice(indice, 0, atletaId);
    return { ...base, reservas };
  }
  const titulares = [...estado.titulares];
  const reservas = [...estado.reservas];
  const ocupante = titulares[destino.vaga];
  if (ocupante === atletaId) {
    return estado;
  }
  const vagaDeOrigem = titulares.indexOf(atletaId);
  const noBanco = reservas.indexOf(atletaId);
  if (vagaDeOrigem >= 0) {
    titulares[vagaDeOrigem] = ocupante;
  } else if (noBanco >= 0) {
    if (ocupante) {
      reservas[noBanco] = ocupante;
    } else {
      reservas.splice(noBanco, 1);
    }
  }
  titulares[destino.vaga] = atletaId;
  return { ...estado, titulares, reservas };
}

export function completa(estado: EstadoDaEscalacao): boolean {
  return estado.titulares.every((t) => t !== null);
}

export function escalados(estado: EstadoDaEscalacao): Set<string> {
  return new Set([...estado.titulares.filter((t): t is string => t !== null), ...estado.reservas]);
}

export type Gravidade = 'critico' | 'atencao';

export interface Aviso {
  readonly gravidade: Gravidade;
  readonly texto: string;
}

/**
 * Aviso ao escalar atleta indisponível, pendurado ou com fadiga alta (com o motivo). Só o status e a
 * fadiga, nunca detalhe clínico.
 */
export function avisoDe(nome: string, status: StatusAtleta | null, fadiga?: Fadiga): Aviso | null {
  const doStatus = avisoDoStatus(nome, status);
  if (fadiga?.nivel !== 'ALTA') return doStatus;
  const texto = `fadiga alta: ${fadiga.motivos.join('; ')}.`;
  return doStatus
    ? { gravidade: doStatus.gravidade, texto: `${doStatus.texto} Também está com ${texto}` }
    : { gravidade: 'atencao', texto: `${nome} está com ${texto}` };
}

function avisoDoStatus(nome: string, status: StatusAtleta | null): Aviso | null {
  switch (status) {
    case 'SUSPENSO':
      return { gravidade: 'critico', texto: `${nome} está suspenso.` };
    case 'LESIONADO':
      return { gravidade: 'critico', texto: `${nome} está lesionado, sem liberação do médico.` };
    case 'EM_RETORNO':
      return { gravidade: 'atencao', texto: `${nome} está em retorno de lesão.` };
    case 'PENDURADO':
      return {
        gravidade: 'atencao',
        texto: `${nome} está pendurado: mais um amarelo e cumpre suspensão.`,
      };
    default:
      return null;
  }
}

/** O que o modo "e se" precisa saber de cada escalado. Nada clínico: só status e nível de fadiga. */
export interface SituacaoDoEscalado {
  readonly id: string;
  readonly nome: string;
  readonly status: StatusAtleta | null;
  readonly fadiga: Fadiga;
}

export interface LinhaDoEfeito {
  readonly rotulo: string;
  readonly antes: number;
  readonly depois: number;
}

export interface EfeitoDaSimulacao {
  readonly contagem: readonly LinhaDoEfeito[];
  /** Avisos de quem entrou na simulação. */
  readonly novos: readonly Aviso[];
  /** Nomes de quem tinha aviso e saiu da escalação. */
  readonly resolvidos: readonly string[];
}

const CONTAGENS: readonly { rotulo: string; conta: (a: SituacaoDoEscalado) => boolean }[] = [
  { rotulo: 'Indisponíveis', conta: (a) => a.status === 'SUSPENSO' || a.status === 'LESIONADO' },
  { rotulo: 'Pendurados', conta: (a) => a.status === 'PENDURADO' },
  { rotulo: 'Em retorno', conta: (a) => a.status === 'EM_RETORNO' },
  { rotulo: 'Fadiga alta', conta: (a) => a.fadiga.nivel === 'ALTA' },
];

/** Modo "e se": como os avisos mudam da escalação de antes para a simulada (titulares e banco). */
export function efeitoDaSimulacao(
  antes: readonly SituacaoDoEscalado[],
  depois: readonly SituacaoDoEscalado[],
): EfeitoDaSimulacao {
  const aviso = (a: SituacaoDoEscalado) => avisoDe(a.nome, a.status, a.fadiga);
  const ids = (lista: readonly SituacaoDoEscalado[]) => new Set(lista.map((a) => a.id));
  const eram = ids(antes);
  const sao = ids(depois);
  return {
    contagem: CONTAGENS.map((c) => ({
      rotulo: c.rotulo,
      antes: antes.filter(c.conta).length,
      depois: depois.filter(c.conta).length,
    })),
    novos: depois
      .filter((a) => !eram.has(a.id))
      .map(aviso)
      .filter((a): a is Aviso => a !== null),
    resolvidos: antes.filter((a) => !sao.has(a.id) && aviso(a) !== null).map((a) => a.nome),
  };
}

/** Quem entrou e quem saiu do time titular em relação à escalação anterior. */
export function comparar(
  atuais: readonly (string | null)[],
  anteriores: readonly string[],
): { entraram: string[]; sairam: string[] } {
  const agora = new Set(atuais.filter((t): t is string => t !== null));
  const antes = new Set(anteriores);
  return {
    entraram: [...agora].filter((id) => !antes.has(id)),
    sairam: [...antes].filter((id) => !agora.has(id)),
  };
}

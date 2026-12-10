import { FadigaDoAtletaResposta, RegraDeFadigaResposta } from '../../api/models';

export type NivelDeFadiga = FadigaDoAtletaResposta['nivel'];
export type TipoDeRegra = RegraDeFadigaResposta['tipo'];

/** O que o campo e as listas mostram da fadiga de um atleta. */
export interface Fadiga {
  readonly nivel: NivelDeFadiga;
  readonly motivos: readonly string[];
  readonly pendencias: readonly string[];
}

export const NAO_CALCULADA: Fadiga = {
  nivel: 'NAO_CALCULADO',
  motivos: ['Fadiga não calculada'],
  pendencias: [],
};

export const ROTULO_DO_NIVEL: Readonly<Record<NivelDeFadiga, string>> = {
  NAO_CALCULADO: 'não calculada',
  BAIXA: 'baixa',
  MEDIA: 'média',
  ALTA: 'alta',
};

/** Classe CSS do anel/selo: nivel-nao-calculado, nivel-baixa… */
export function classeDoNivel(nivel: NivelDeFadiga): string {
  return 'nivel-' + nivel.toLowerCase().replace('_', '-');
}

/** "Fadiga alta: 4 jogos em 11 dias (limite: 4); …" */
export function textoDaFadiga(f: Fadiga): string {
  return `Fadiga ${ROTULO_DO_NIVEL[f.nivel]}: ${f.motivos.join('; ')}`;
}

export interface DescricaoDoTipo {
  readonly rotulo: string;
  readonly usaJanela: boolean;
  /** Unidade do limite, para o campo e a frase. */
  readonly unidade: string;
  readonly inteiro: boolean;
  readonly maximo: number;
}

/** Mesmos limites do back (TipoDeRegra). */
export const TIPOS: Readonly<Record<TipoDeRegra, DescricaoDoTipo>> = {
  MINUTOS_JOGADOS: {
    rotulo: 'Minutos jogados',
    usaJanela: true,
    unidade: 'min',
    inteiro: true,
    maximo: 10000,
  },
  JOGOS_NA_JANELA: {
    rotulo: 'Jogos na janela',
    usaJanela: true,
    unidade: 'jogos',
    inteiro: true,
    maximo: 30,
  },
  INTERVALO_CURTO: {
    rotulo: 'Intervalo curto entre jogos',
    usaJanela: false,
    unidade: 'dias',
    inteiro: true,
    maximo: 30,
  },
  CARGA_DE_TREINO: {
    rotulo: 'Carga de treino',
    usaJanela: true,
    unidade: '',
    inteiro: false,
    maximo: 9999999.99,
  },
};

export const ORDEM_DOS_TIPOS: readonly TipoDeRegra[] = [
  'MINUTOS_JOGADOS',
  'JOGOS_NA_JANELA',
  'INTERVALO_CURTO',
  'CARGA_DE_TREINO',
];

export const JANELA_MAXIMA = 56;

/** Frase da regra: "Fadiga alta com 270 min ou mais em 7 dias". */
export function fraseDaRegra(r: {
  tipo: TipoDeRegra;
  janelaDias?: number | null;
  limite?: number | null;
  nivel: 'MEDIA' | 'ALTA';
}): string {
  const nivel = ROTULO_DO_NIVEL[r.nivel];
  const limite =
    r.limite == null ? '…' : r.limite.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const janela =
    r.janelaDias == null ? '…' : `${r.janelaDias} ${r.janelaDias === 1 ? 'dia' : 'dias'}`;
  switch (r.tipo) {
    case 'MINUTOS_JOGADOS':
      return `Fadiga ${nivel} com ${limite} min jogados ou mais em ${janela}`;
    case 'JOGOS_NA_JANELA':
      return `Fadiga ${nivel} com ${limite} jogos ou mais em ${janela}`;
    case 'INTERVALO_CURTO':
      return `Fadiga ${nivel} com menos de ${limite} dias desde o último jogo`;
    case 'CARGA_DE_TREINO':
      return `Fadiga ${nivel} com carga de treino de ${limite} ou mais em ${janela}`;
  }
}

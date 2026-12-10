import { MinutosDaPartidaResposta, ResumoDeCargaResposta } from '../../api/models';

export function resumo(dados: Partial<ResumoDeCargaResposta> = {}): ResumoDeCargaResposta {
  return {
    atletaId: 'a1',
    nome: 'João Pedro',
    posicao: 'VOLANTE',
    sessoes: 3,
    minutosDeTreino: 210,
    cargaTotal: 1260,
    jogos: 2,
    minutosJogados: 170,
    jogosEmSequencia: 2,
    ultimoJogo: '2026-12-06',
    diasDesdeUltimoJogo: 2,
    menorIntervaloDias: 3,
    ...dados,
  };
}

export const CAIO = resumo({
  atletaId: 'a2',
  nome: 'Caio Lima',
  posicao: 'ZAGUEIRO',
  sessoes: 0,
  minutosDeTreino: 0,
  cargaTotal: 0,
  jogos: 0,
  minutosJogados: 0,
  jogosEmSequencia: 0,
  ultimoJogo: null,
  diasDesdeUltimoJogo: null,
  menorIntervaloDias: null,
});

export function minutos(dados: Partial<MinutosDaPartidaResposta> = {}): MinutosDaPartidaResposta {
  return {
    partidaId: 'p1',
    comEscalacao: true,
    podeRegistrar: true,
    duracaoMin: 90,
    duracaoRegistrada: false,
    participacoes: [
      { atletaId: 'a1', titular: true, entrada: 0, saida: 60, minutos: 60, expulso: false },
      { atletaId: 'a2', titular: true, entrada: 0, saida: 90, minutos: 90, expulso: false },
      { atletaId: 'a3', titular: false, entrada: 60, saida: 90, minutos: 30, expulso: false },
    ],
    substituicoes: [{ minuto: 60, saiId: 'a1', entraId: 'a3' }],
    reservas: ['a3', 'a4'],
    inconsistencia: null,
    ...dados,
  };
}

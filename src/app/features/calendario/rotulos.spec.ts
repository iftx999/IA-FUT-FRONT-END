import { PartidaResposta } from '../../api/models';
import { desfechoPara, rotuloRodada } from './rotulos';

function partida(golsMandante: number | null, golsVisitante: number | null): PartidaResposta {
  return {
    id: 'p',
    competicao: { id: 'c', nome: 'Liga' },
    rodada: { numero: 1, descricao: null },
    dataHora: '2027-04-18T19:00:00Z',
    mandante: { id: 'nosso', nome: 'Nosso', sigla: 'NOS' },
    visitante: { id: 'rival', nome: 'Rival', sigla: 'RIV' },
    situacao: golsMandante === null ? 'AGENDADA' : 'ENCERRADA',
    golsMandante,
    golsVisitante,
    resultadoManual: false,
  };
}

describe('rótulos do calendário', () => {
  it('lê o resultado pelo lado do clube', () => {
    expect(desfechoPara(partida(2, 1), 'nosso')).toBe('vitoria');
    expect(desfechoPara(partida(2, 1), 'rival')).toBe('derrota');
    expect(desfechoPara(partida(0, 0), 'nosso')).toBe('empate');
    expect(desfechoPara(partida(2, 1), 'outro')).toBeNull();
    expect(desfechoPara(partida(null, null), 'nosso')).toBeNull();
  });

  it('usa a descrição da rodada quando houver', () => {
    expect(rotuloRodada({ numero: 5, descricao: null })).toBe('Rodada 5');
    expect(rotuloRodada({ numero: 8, descricao: 'Final' })).toBe('Final');
  });
});

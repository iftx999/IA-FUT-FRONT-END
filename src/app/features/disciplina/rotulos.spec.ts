import { marcadoresDeAcumulo, rotuloJogos, rotuloMinuto } from './rotulos';

describe('rótulos da disciplina', () => {
  it('marca os amarelos já recebidos até o limite', () => {
    expect(marcadoresDeAcumulo(2, 3)).toEqual([true, true, false]);
    expect(marcadoresDeAcumulo(0, 2)).toEqual([false, false]);
  });

  it('escreve jogos e minuto', () => {
    expect(rotuloJogos(1)).toBe('1 jogo');
    expect(rotuloJogos(2)).toBe('2 jogos');
    expect(rotuloMinuto(45)).toBe("45'");
    expect(rotuloMinuto(null)).toBe('');
  });
});

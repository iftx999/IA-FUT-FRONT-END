import { antecedencia, daquiA, duracao, plural, porcentagem, volume } from './rotulos';

describe('rótulos do painel de fontes', () => {
  it('formata taxa, tempo e volume sem inventar valor', () => {
    expect(porcentagem(null)).toBe('–');
    expect(porcentagem(0.254)).toBe('25%');
    expect(duracao(null)).toBe('–');
    expect(duracao(850)).toBe('850 ms');
    expect(duracao(2400)).toBe('2,4 s');
    expect(volume(512)).toBe('512 B');
    expect(volume(20480)).toBe('20 KB');
    expect(volume(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('diz quando é a próxima coleta', () => {
    const agora = new Date('2026-12-08T12:00:00Z');
    expect(daquiA('2026-12-08T11:00:00Z', agora)).toBe('agora');
    expect(daquiA('2026-12-08T12:25:00Z', agora)).toBe('em 25 min');
    expect(daquiA('2026-12-08T15:00:00Z', agora)).toBe('em 3 h');
    expect(daquiA('2026-12-11T12:00:00Z', agora)).toBe('em 3 dias');
  });

  it('descreve a janela da coleta', () => {
    expect(antecedencia(120)).toBe('2 h antes do jogo');
    expect(antecedencia(30)).toBe('30 min antes do jogo');
    expect(antecedencia(-180)).toBe('3 h depois do início');
  });

  it('concorda o número', () => {
    expect(plural(1, 'pausada', 'pausadas')).toBe('pausada');
    expect(plural(0, 'pausada', 'pausadas')).toBe('pausadas');
  });
});

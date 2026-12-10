import { dataBr, idade, siglaPosicao, status } from './rotulos';

describe('rótulos do elenco', () => {
  it('idade conta aniversário ainda não completado no ano', () => {
    expect(idade('2000-05-10', '2026-05-09')).toBe(25);
    expect(idade('2000-05-10', '2026-05-10')).toBe(26);
    expect(idade('2000-02-29', '2026-02-28')).toBe(25);
  });

  it('formata data sem depender de fuso', () => {
    expect(dataBr('2027-12-31')).toBe('31/12/2027');
  });

  it('sigla e grupo de status', () => {
    expect(siglaPosicao('ZAGUEIRO')).toBe('ZAG');
    expect(status('LESIONADO').grupo).toBe('critico');
    expect(status('PENDURADO').grupo).toBe('atencao');
  });
});

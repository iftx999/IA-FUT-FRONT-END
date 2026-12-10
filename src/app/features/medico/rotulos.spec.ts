import { acoesDeSituacao, diasEntre, rotuloPrevisao, tempoDesde } from './rotulos';

describe('rótulos do departamento médico', () => {
  it('oferece só as transições que o back aceita', () => {
    expect(acoesDeSituacao('ATIVA').map((a) => a.para)).toEqual(['EM_RETORNO', 'LIBERADA']);
    expect(acoesDeSituacao('EM_RETORNO').map((a) => a.para)).toEqual(['ATIVA', 'LIBERADA']);
    expect(acoesDeSituacao('LIBERADA')).toEqual([]);
  });

  it('conta dias e descreve previsão e tempo desde a lesão', () => {
    expect(diasEntre('2026-12-01', '2026-12-07')).toBe(6);
    expect(rotuloPrevisao(null, '2026-12-07')).toBe('Sem previsão');
    expect(rotuloPrevisao('2026-12-08', '2026-12-07')).toBe('08/12 · em 1 dia');
    expect(rotuloPrevisao('2026-12-07', '2026-12-07')).toBe('07/12 · hoje');
    expect(rotuloPrevisao('2026-12-01', '2026-12-07')).toBe('01/12 · vencida');
    expect(tempoDesde('2026-12-07', '2026-12-07')).toBe('hoje');
    expect(tempoDesde('2026-12-04', '2026-12-07')).toBe('há 3 dias');
  });
});

import {
  diaEMes,
  diasDoPeriodo,
  haQuantosDias,
  hojeEmBrasilia,
  modeloDePlanilha,
  periodo,
  somarDias,
} from './periodo';

describe('periodo', () => {
  it('usa o dia de Brasília mesmo perto da meia-noite UTC', () => {
    // 02:30 UTC de 9/12 ainda é 8/12 em Brasília.
    expect(hojeEmBrasilia(new Date('2026-12-09T02:30:00Z'))).toBe('2026-12-08');
  });

  it('soma dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('período de 7 dias inclui hoje', () => {
    expect(periodo(7, '2026-12-08')).toEqual({ de: '2026-12-02', ate: '2026-12-08' });
    expect(diasDoPeriodo('2026-12-02', '2026-12-08')).toHaveLength(7);
  });

  it('formata datas e distâncias', () => {
    expect(diaEMes('2026-12-07')).toBe('07/12');
    expect(haQuantosDias(0)).toBe('hoje');
    expect(haQuantosDias(1)).toBe('ontem');
    expect(haQuantosDias(5)).toBe('há 5 dias');
    expect(haQuantosDias(null)).toBe('–');
  });

  it('modelo de planilha tem o cabeçalho que o back espera', () => {
    const modelo = modeloDePlanilha('João Pedro', '2026-12-08');
    expect(modelo.split('\r\n')[0]).toBe('atleta;data;sessao;minutos;carga;pse');
    expect(modelo).toContain('João Pedro;08/12/2026;1;75;450;6');
  });
});

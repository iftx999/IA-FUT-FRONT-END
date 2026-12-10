import {
  blocoDeData,
  dataEHoraLocal,
  dataPorExtenso,
  distanciaEmDias,
  paraIsoComFuso,
} from './datas';

describe('datas do calendário', () => {
  it('mostra o instante UTC no horário de Brasília', () => {
    expect(dataEHoraLocal('2027-04-18T19:00:00Z')).toEqual({ data: '2027-04-18', hora: '16:00' });
    expect(dataEHoraLocal('2027-04-19T01:30:00Z')).toEqual({ data: '2027-04-18', hora: '22:30' });
  });

  it('converte data e hora digitadas para ISO com o deslocamento de Brasília', () => {
    expect(paraIsoComFuso('2027-04-18', '16:00')).toBe('2027-04-18T16:00:00-03:00');
    expect(new Date(paraIsoComFuso('2027-04-18', '22:30')).toISOString()).toBe(
      '2027-04-19T01:30:00.000Z',
    );
  });

  it('monta os textos da lista e do destaque', () => {
    expect(blocoDeData('2027-04-18T19:00:00Z')).toEqual({
      dia: '18',
      mes: 'abr',
      semana: 'dom',
      hora: '16:00',
    });
    const ref = new Date('2027-01-10T12:00:00Z');
    expect(dataPorExtenso('2027-04-18T19:00:00Z', ref)).toBe('dom, 18 de abril · 16:00');
    expect(dataPorExtenso('2028-02-01T19:00:00Z', ref)).toBe('ter, 1 de fevereiro de 2028 · 16:00');
  });

  it('conta dias pelo calendário de Brasília', () => {
    const agora = new Date('2027-04-15T23:00:00Z'); // 20h do dia 15 em Brasília
    expect(distanciaEmDias('2027-04-16T01:00:00Z', agora)).toBe('hoje'); // 22h do dia 15
    expect(distanciaEmDias('2027-04-16T15:00:00Z', agora)).toBe('amanhã');
    expect(distanciaEmDias('2027-04-18T19:00:00Z', agora)).toBe('em 3 dias');
    expect(distanciaEmDias('2027-04-12T19:00:00Z', agora)).toBe('há 3 dias');
  });
});

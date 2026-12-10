import { corCss, faixa, zonaDa } from './rotulos';

describe('rótulos da classificação', () => {
  const zonas = [
    { inicio: 1, fim: 4, nome: 'Libertadores', cor: 'PRINCIPAL' as const },
    { inicio: 17, fim: 20, nome: 'Rebaixamento', cor: 'PERIGO' as const },
  ];

  it('acha a zona da posição', () => {
    expect(zonaDa(3, zonas)?.nome).toBe('Libertadores');
    expect(zonaDa(10, zonas)).toBeNull();
    expect(zonaDa(20, zonas)?.nome).toBe('Rebaixamento');
  });

  it('usa o tema do clube nas zonas e a cor de status no perigo', () => {
    expect(corCss('PRINCIPAL')).toContain('--gf-destaque');
    expect(corCss('PERIGO')).toBe('var(--status-critico)');
  });

  it('descreve a faixa', () => {
    expect(faixa({ inicio: 1, fim: 4 })).toBe('1º a 4º');
    expect(faixa({ inicio: 20, fim: 20 })).toBe('20º');
  });
});

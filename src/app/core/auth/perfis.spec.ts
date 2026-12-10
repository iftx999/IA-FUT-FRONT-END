import { destinoSeguro, rotaInicial } from './perfis';

describe('perfis', () => {
  it('sem perfil, a rota inicial é o login', () => {
    expect(rotaInicial(null)).toBe('/login');
    expect(rotaInicial('MEDICO')).toBe('/departamento-medico');
  });

  it.each([
    ['/usuarios', '/usuarios'],
    ['/inicio?x=1', '/inicio?x=1'],
    [null, null],
    ['', null],
    ['https://malicioso.com', null],
    ['//malicioso.com', null],
    ['/\\malicioso.com', null],
    ['/login?retorno=/x', null],
  ])('destinoSeguro(%s) = %s', (entrada, esperado) => {
    expect(destinoSeguro(entrada)).toBe(esperado);
  });
});

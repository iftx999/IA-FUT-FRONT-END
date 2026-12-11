import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Perfil } from './perfis';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';

describe('guards de rota', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...providersDeTeste(), provideRouter(routes)] });
  });

  async function navegar(url: string): Promise<string> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  it('sem sessão, rota protegida vai para o login guardando o retorno', async () => {
    expect(await navegar('/usuarios')).toBe('/login?retorno=%2Fusuarios');
  });

  it('com sessão, a raiz leva à rota inicial do perfil', async () => {
    entrarComo('PREPARACAO_FISICA');
    expect(await navegar('/')).toBe('/carga');
  });

  it('com sessão, o login redireciona para a rota inicial', async () => {
    entrarComo('ANALISTA');
    expect(await navegar('/login')).toBe('/inicio');
  });

  it('quem precisa ativar as duas etapas não sai da tela de ativar', async () => {
    entrarComo('MEDICO', 't', true);
    expect(await navegar('/departamento-medico')).toBe('/ativar-duas-etapas');
  });

  it('quem não precisa não cai na tela de ativar', async () => {
    entrarComo('ANALISTA');
    expect(await navegar('/ativar-duas-etapas')).toBe('/inicio');
  });

  it.each<[Perfil, string]>([
    ['GESTOR', '/usuarios'],
    ['COMISSAO_TECNICA', '/acesso-negado'],
    ['PREPARACAO_FISICA', '/acesso-negado'],
    ['MEDICO', '/acesso-negado'],
    ['ANALISTA', '/acesso-negado'],
  ])('%s em /usuarios termina em %s', async (perfil, esperado) => {
    entrarComo(perfil);
    expect(await navegar('/usuarios')).toBe(esperado);
  });
});

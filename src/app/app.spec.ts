import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { entrarComo, providersDeTeste } from '../testing/autenticacao';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [...providersDeTeste(), provideRouter(routes)],
    }).compileComponents();
  });

  async function renderizar(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function itensDoMenu(el: HTMLElement): (string | undefined)[] {
    return Array.from(el.querySelectorAll('aside nav a')).map((a) => a.textContent?.trim());
  }

  it('sem sessão não mostra o menu', async () => {
    const el = await renderizar();
    expect(el.querySelector('aside nav')).toBeNull();
  });

  it('o menu mostra Clube e Usuários só para o GESTOR', async () => {
    entrarComo('GESTOR');
    const el = await renderizar();
    expect(itensDoMenu(el)).toEqual([
      'Início',
      'Elenco',
      'Tática',
      'Disciplina',
      'Carga',
      'Calendário',
      'Catálogo de fontes',
      'Saúde das fontes',
      'Revisão de nomes',
      'Fatos verificados',
      'Clube',
      'Usuários',
      'Dados pessoais',
      'Acessos médicos',
    ]);
    expect(el.querySelector('.usuario')?.textContent).toContain('Gestor');
  });

  it('o menu esconde Clube e Usuários dos demais perfis', async () => {
    entrarComo('COMISSAO_TECNICA');
    const el = await renderizar();
    expect(itensDoMenu(el)).toEqual([
      'Início',
      'Elenco',
      'Tática',
      'Disciplina',
      'Carga',
      'Calendário',
    ]);
  });

  it('a revisão de nomes aparece para o ANALISTA', async () => {
    entrarComo('ANALISTA');
    const el = await renderizar();
    expect(itensDoMenu(el)).toContain('Revisão de nomes');
    expect(itensDoMenu(el)).toContain('Fatos verificados');
  });

  it('o departamento médico aparece só para o MEDICO', async () => {
    entrarComo('MEDICO');
    const el = await renderizar();
    expect(itensDoMenu(el)).toEqual([
      'Início',
      'Elenco',
      'Tática',
      'Disciplina',
      'Dep. médico',
      'Calendário',
      'Dados pessoais',
    ]);
  });
});

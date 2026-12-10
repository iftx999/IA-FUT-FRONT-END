import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Sessao } from './sessao';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';

describe('Sessao', () => {
  let sessao: Sessao;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: providersDeTeste() });
    sessao = TestBed.inject(Sessao);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('login guarda token em memória e carrega o usuário', () => {
    entrarComo('GESTOR');
    expect(sessao.autenticado()).toBe(true);
    expect(sessao.perfil()).toBe('GESTOR');
    expect(sessao.token()).toBe('token-1');
    expect(sessao.temPerfil(['GESTOR', 'MEDICO'])).toBe(true);
    expect(sessao.temPerfil(['MEDICO'])).toBe(false);
  });

  it('não grava nada da sessão no armazenamento do navegador', () => {
    entrarComo('MEDICO');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('renovações simultâneas usam uma única requisição', () => {
    const tokens: string[] = [];
    sessao.renovar().subscribe((t) => tokens.push(t));
    sessao.renovar().subscribe((t) => tokens.push(t));
    http
      .expectOne('/api/v1/auth/renovar')
      .flush({ tokenAcesso: 'novo', tipo: 'Bearer', expiraEmSegundos: 900 });
    expect(tokens).toEqual(['novo', 'novo']);
    expect(sessao.token()).toBe('novo');
  });

  it('restaurar sem cookie válido deixa a sessão vazia', async () => {
    const promessa = sessao.restaurar();
    http
      .expectOne('/api/v1/auth/renovar')
      .flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    await promessa;
    expect(sessao.autenticado()).toBe(false);
  });

  it('sair limpa a sessão mesmo se o servidor falhar', () => {
    entrarComo('GESTOR');
    sessao.sair().subscribe();
    http.expectOne('/api/v1/auth/sair').flush(null, { status: 500, statusText: 'Erro' });
    expect(sessao.autenticado()).toBe(false);
    expect(sessao.token()).toBeNull();
  });
});

import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Sessao } from './sessao';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { telaExplicaO403 } from './interceptor';

describe('autenticacaoInterceptor', () => {
  let http: HttpTestingController;
  let cliente: HttpClient;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: providersDeTeste() });
    http = TestBed.inject(HttpTestingController);
    cliente = TestBed.inject(HttpClient);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('anexa o token de acesso', () => {
    entrarComo('GESTOR', 'abc');
    cliente.get('/api/v1/usuarios').subscribe();
    const req = http.expectOne('/api/v1/usuarios');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush({});
  });

  it('não mexe nas rotas de autenticação', () => {
    entrarComo('GESTOR', 'abc');
    cliente.post('/api/v1/auth/renovar', null).subscribe({ error: () => undefined });
    const req = http.expectOne('/api/v1/auth/renovar');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectNone('/api/v1/auth/renovar');
  });

  it('token expirado: renova uma vez e repete a requisição com o token novo', () => {
    entrarComo('GESTOR', 'velho');
    let resposta: unknown;
    cliente.get('/api/v1/me').subscribe((r) => (resposta = r));

    http.expectOne('/api/v1/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    http
      .expectOne('/api/v1/auth/renovar')
      .flush({ tokenAcesso: 'novo', tipo: 'Bearer', expiraEmSegundos: 900 });
    const repetida = http.expectOne('/api/v1/me');
    expect(repetida.request.headers.get('Authorization')).toBe('Bearer novo');
    repetida.flush({ ok: true });

    expect(resposta).toEqual({ ok: true });
  });

  it('se a renovação falhar, encerra a sessão e volta para o login', () => {
    entrarComo('GESTOR', 'velho');
    let falhou = false;
    cliente.get('/api/v1/me').subscribe({ error: () => (falhou = true) });

    http.expectOne('/api/v1/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/v1/auth/renovar').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(falhou).toBe(true);
    expect(TestBed.inject(Sessao).autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('403 leva à tela de acesso negado sem derrubar a sessão', () => {
    entrarComo('MEDICO');
    cliente.get('/api/v1/usuarios').subscribe({ error: () => undefined });
    http.expectOne('/api/v1/usuarios').flush(null, { status: 403, statusText: 'Forbidden' });

    expect(navegar).toHaveBeenCalledWith(['/acesso-negado']);
    expect(TestBed.inject(Sessao).autenticado()).toBe(true);
  });

  it('403 de permissão definida pelo clube fica na tela, que explica', () => {
    entrarComo('MEDICO');
    let status = 0;
    cliente
      .get('/api/v1/partidas/p1/relatorios', { context: telaExplicaO403() })
      .subscribe({ error: (e: { status: number }) => (status = e.status) });
    http
      .expectOne('/api/v1/partidas/p1/relatorios')
      .flush(null, { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
    expect(navegar).not.toHaveBeenCalled();
  });
});

import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { formularioDe, providersDeTeste, usuarioDeTeste } from '../../../testing/autenticacao';
import Login from './login';

const LOGIN = '/api/v1/auth/login';
const NEGADO = { status: 401, statusText: 'Unauthorized' };

describe('Login', () => {
  function montar() {
    TestBed.configureTestingModule({ providers: [...providersDeTeste(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const enviar = (valor: object) => {
      formularioDe(fixture).patchValue(valor);
      raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    const recusar = (corpo: object) => {
      http.expectOne(LOGIN).flush(corpo, NEGADO);
      fixture.detectChanges();
    };
    return { http, navegar, raiz, enviar, recusar };
  }

  it('pede o código depois da senha certa e entra com ele', () => {
    const t = montar();
    t.enviar({ email: 'ana@clube.dev', senha: 'a senha' });
    t.recusar({ segundoFator: 'EXIGIDO', detail: 'Informe o código.' });
    expect(t.raiz.textContent).toContain('Confirme que é você');
    expect(t.raiz.querySelector('input[type=password]')).toBeNull();
    expect(t.raiz.querySelector('[role=alert]')).toBeNull();
    expect(t.raiz.querySelector('mat-error')).toBeNull();
    expect(t.raiz.textContent).toContain('Use um código de recuperação');

    t.enviar({ codigo: '' });
    t.http.expectNone(LOGIN);
    t.enviar({ codigo: '000000' });
    t.recusar({ segundoFator: 'INCORRETO', detail: 'Código incorreto ou já usado.' });
    expect(t.raiz.querySelector('[role=alert]')?.textContent).toContain('Código incorreto');

    t.enviar({ codigo: '123456' });
    const login = t.http.expectOne(LOGIN);
    expect(login.request.body).toEqual({
      email: 'ana@clube.dev',
      senha: 'a senha',
      codigo: '123456',
    });
    login.flush({ tokenAcesso: 't', tipo: 'Bearer', expiraEmSegundos: 900 });
    t.http.expectOne('/api/v1/me').flush(usuarioDeTeste('GESTOR'));
    expect(t.navegar).toHaveBeenCalledWith('/inicio');
    t.http.verify();
  });

  it('senha errada limpa a senha e não pede código', () => {
    const t = montar();
    t.enviar({ email: 'ana@clube.dev', senha: 'errada' });
    t.recusar({ detail: 'E-mail ou senha inválidos.' });
    expect(t.raiz.querySelector('[role=alert]')?.textContent).toContain('E-mail ou senha');
    expect(t.raiz.querySelector<HTMLInputElement>('input[type=password]')?.value).toBe('');
    t.http.verify();
  });
});

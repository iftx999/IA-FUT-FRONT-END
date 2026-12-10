import { HttpTestingController } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { providersDeTeste, usuarioDeTeste } from '../../../testing/autenticacao';
import DefinirSenha from './definir-senha';
import EsqueciASenha from './esqueci-a-senha';

describe('Senha sem sessão', () => {
  let http: HttpTestingController;

  function montar<T>(componente: Type<T>, fragment: string | null = null): ComponentFixture<T> {
    TestBed.configureTestingModule({
      providers: [
        ...providersDeTeste(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { fragment, queryParamMap: new Map() } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  function digitar(fixture: ComponentFixture<unknown>, seletor: string, valor: string): void {
    const campo = fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function enviar(fixture: ComponentFixture<unknown>): void {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function texto(fixture: ComponentFixture<unknown>): string {
    return (fixture.nativeElement as HTMLElement).textContent.replace(/\s+/g, ' ');
  }

  function abrirConvite(): ComponentFixture<DefinirSenha> {
    const fixture = montar(DefinirSenha, 'o-token');
    const link = http.expectOne('/api/v1/auth/senha/link');
    expect(link.request.body).toEqual({ token: 'o-token' });
    link.flush({ tipo: 'CONVITE', nome: 'Ana', email: 'ana@clube.dev', clube: 'Clube A' });
    http.expectOne('/api/v1/auth/senha/politica').flush({ tamanhoMinimo: 10 });
    fixture.detectChanges();
    return fixture;
  }

  it('pede o link e não diz se o e-mail existe', () => {
    const fixture = montar(EsqueciASenha);
    enviar(fixture);
    http.expectNone('/api/v1/auth/senha/esqueci');

    digitar(fixture, 'input', 'ana@clube.dev');
    enviar(fixture);
    http.expectOne('/api/v1/auth/senha/esqueci').flush(null, { status: 202, statusText: 'ok' });
    fixture.detectChanges();
    expect(texto(fixture)).toContain('Se ana@clube.dev tiver cadastro');
  });

  it('convite: mostra o clube, exige o tamanho mínimo, define a senha e entra', () => {
    const fixture = abrirConvite();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(texto(fixture)).toContain('escolha a senha para acessar o Clube A com ana@clube.dev');

    digitar(fixture, 'input[type=password]', 'curta');
    enviar(fixture);
    http.expectNone('/api/v1/auth/senha/definir');

    digitar(fixture, 'input[type=password]', 'uma frase comprida');
    enviar(fixture);
    const definir = http.expectOne('/api/v1/auth/senha/definir');
    expect(definir.request.body).toEqual({ token: 'o-token', senha: 'uma frase comprida' });
    definir.flush(null, { status: 204, statusText: 'ok' });
    const login = http.expectOne('/api/v1/auth/login');
    expect(login.request.body).toEqual({ email: 'ana@clube.dev', senha: 'uma frase comprida' });
    login.flush({ tokenAcesso: 't', tipo: 'Bearer', expiraEmSegundos: 900 });
    http.expectOne('/api/v1/me').flush(usuarioDeTeste('MEDICO'));
    expect(navegar).toHaveBeenCalledWith('/departamento-medico', { replaceUrl: true });
  });

  it('link recusado na hora de salvar vira aviso, sem formulário', () => {
    const fixture = abrirConvite();
    digitar(fixture, 'input[type=password]', 'uma frase comprida');
    enviar(fixture);
    http
      .expectOne('/api/v1/auth/senha/definir')
      .flush({ detail: 'x' }, { status: 410, statusText: 'Gone' });
    fixture.detectChanges();
    expect(texto(fixture)).toContain('Este link não vale mais');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('sem token no endereço nem chama a API', () => {
    const fixture = montar(DefinirSenha);
    expect(texto(fixture)).toContain('Este link não vale mais');
  });
});

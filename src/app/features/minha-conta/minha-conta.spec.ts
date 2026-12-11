import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  entrarComo,
  formularioDe,
  providersDeTeste,
  usuarioDeTeste,
} from '../../../testing/autenticacao';
import { Sessao } from '../../core/auth/sessao';
import MinhaConta from './minha-conta';

describe('MinhaConta', () => {
  function montar() {
    TestBed.configureTestingModule({ providers: [...providersDeTeste(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(MinhaConta);
    fixture.detectChanges();
    http.expectOne('/api/v1/auth/senha/politica').flush({ tamanhoMinimo: 10 });
    http.expectOne('/api/v1/me/segundo-fator').flush({
      disponivel: true,
      obrigatorio: false,
      ativadoEm: null,
      codigosRestantes: 0,
    });
    fixture.detectChanges();
    const trocar = (atual: string, nova: string) => {
      formularioDe(fixture).setValue({ atual, nova });
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { http, fixture, trocar, texto: () => fixture.nativeElement.textContent as string };
  }

  it('troca a senha e segue com a sessão nova', () => {
    const { http, fixture, trocar, texto } = montar();
    trocar('a senha antiga', 'curta');
    http.expectNone('/api/v1/me/senha');

    trocar('a senha antiga', 'uma frase comprida');
    http
      .expectOne('/api/v1/me/senha')
      .flush({ tokenAcesso: 't2', tipo: 'Bearer', expiraEmSegundos: 900 });
    expect(TestBed.inject(Sessao).token()).toBe('t2');
    http.expectOne('/api/v1/me').flush(usuarioDeTeste('ANALISTA'));
    fixture.detectChanges();
    expect(texto()).toContain('Senha trocada');
    expect(formularioDe(fixture).value).toEqual({ atual: '', nova: '' });
    http.verify();
  });

  it('mostra o motivo da recusa', () => {
    const { http, fixture, trocar, texto } = montar();
    trocar('errada', 'uma frase comprida');
    http
      .expectOne('/api/v1/me/senha')
      .flush({ detail: 'A senha atual não confere.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(texto()).toContain('A senha atual não confere.');
    http.verify();
  });
});

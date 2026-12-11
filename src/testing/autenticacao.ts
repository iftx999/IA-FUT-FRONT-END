import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup, FormGroupDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideApiConfiguration } from '../app/api/api-configuration';
import { UsuarioResposta } from '../app/api/models';
import { autenticacaoInterceptor } from '../app/core/auth/interceptor';
import { Perfil } from '../app/core/auth/perfis';
import { Sessao } from '../app/core/auth/sessao';

/** Providers comuns aos testes que fazem HTTP pela sessão e pelo interceptor. */
export function providersDeTeste(): (Provider | EnvironmentProviders)[] {
  return [
    provideApiConfiguration(''),
    provideHttpClient(withInterceptors([autenticacaoInterceptor])),
    provideHttpClientTesting(),
  ];
}

export function usuarioDeTeste(perfil: Perfil, deveAtivarDuasEtapas = false): UsuarioResposta {
  return { id: '1', nome: 'Teste', email: 'teste@clube.dev', perfil, deveAtivarDuasEtapas };
}

/** Faz login simulado: responde ao POST de login e ao GET /me. */
export function entrarComo(perfil: Perfil, token = 'token-1', deveAtivarDuasEtapas = false): void {
  const http = TestBed.inject(HttpTestingController);
  TestBed.inject(Sessao).entrar('teste@clube.dev', 'senha').subscribe();
  http
    .expectOne('/api/v1/auth/login')
    .flush({ tokenAcesso: token, tipo: 'Bearer', expiraEmSegundos: 900 });
  http.expectOne('/api/v1/me').flush(usuarioDeTeste(perfil, deveAtivarDuasEtapas));
}

/**
 * Formulário reativo de um componente renderizado (o n-ésimo, na ordem do DOM). Para selects do
 * Material, que não são <select> nativos, os testes mudam o valor pelo próprio formulário.
 */
export function formularioDe(fixture: ComponentFixture<unknown>, indice = 0): FormGroup {
  const formularios = fixture.debugElement.queryAll(By.directive(FormGroupDirective));
  return formularios[indice].injector.get(FormGroupDirective).form;
}

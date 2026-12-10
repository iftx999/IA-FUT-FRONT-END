import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providersDeTeste } from '../../../testing/autenticacao';
import { cartao } from './dados-de-teste';
import { HistoricoCartoes } from './historico-cartoes';

describe('HistoricoCartoes', () => {
  it('lista os cartões do atleta e avisa quando há mais que a página', async () => {
    TestBed.configureTestingModule({
      imports: [HistoricoCartoes],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HistoricoCartoes);
    fixture.componentRef.setInput('atletaId', 'a1');
    fixture.detectChanges();

    http
      .expectOne((r) => r.url === '/api/v1/atletas/a1/cartoes')
      .flush({
        itens: [cartao(), cartao({ id: 'k2', tipo: 'VERMELHO', minuto: null })],
        pagina: 0,
        tamanho: 2,
        totalItens: 5,
        totalPaginas: 3,
      });
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.textContent).toContain('Clube Local × Flamengo');
    expect(el.textContent).toContain('Mostrando os 2 mais recentes de 5');
    http.verify();
  });
});

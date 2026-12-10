import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import Inicio from './inicio';

describe('Inicio', () => {
  it('cumprimenta, resume o elenco por status e setor e lista quem não está apto', async () => {
    TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    entrarComo('PREPARACAO_FISICA');
    const fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
    const base = { dataNascimento: '2000-01-01', posicao: 'VOLANTE' as const, ativo: true };
    http
      .expectOne((r) => r.url === '/api/v1/atletas')
      .flush({
        itens: [
          { ...base, id: '1', nome: 'A', status: 'APTO' },
          { ...base, id: '2', nome: 'B', status: 'PENDURADO' },
          { ...base, id: '3', nome: 'C', status: 'LESIONADO' },
          { ...base, id: '4', nome: 'D', status: 'SUSPENSO' },
        ],
        pagina: 0,
        tamanho: 100,
        totalItens: 4,
        totalPaginas: 1,
      });
    http
      .expectOne((r) => r.url === '/api/v1/indisponibilidades')
      .flush({
        itens: [
          {
            atleta: { id: '3', nome: 'C', posicao: 'VOLANTE' },
            status: 'LESIONADO',
            previsaoRetorno: '2099-01-20',
          },
        ],
        pagina: 0,
        tamanho: 100,
        totalItens: 1,
        totalPaginas: 1,
      });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent).toContain('Olá, Teste');
    const numeros = Array.from(el.querySelectorAll('.kpi strong')).map((n) =>
      n.textContent?.trim(),
    );
    expect(numeros).toEqual(['4', '1', '1', '2']);
    // Só a data de retorno, sem diagnóstico, e só para quem está fora por lesão.
    const previsoes = Array.from(el.querySelectorAll('.previsao')).map((p) => p.textContent);
    expect(previsoes).toHaveLength(1);
    expect(previsoes[0]).toContain('Retorno: 20/01');
    http.verify();
  });
});

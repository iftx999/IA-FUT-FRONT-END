import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { lesao } from './dados-de-teste';
import LesaoDetalhe from './lesao-detalhe';

describe('LesaoDetalhe', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LesaoDetalhe],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(dados = lesao()) {
    entrarComo('MEDICO');
    const fixture = TestBed.createComponent(LesaoDetalhe);
    fixture.componentRef.setInput('id', 'l1');
    fixture.detectChanges();
    http.expectOne('/api/v1/lesoes/l1').flush(dados);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function botao(el: HTMLElement, texto: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(texto));
  }

  it('libera a lesão (alta)', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Lesão muscular grau 1');
    botao(el, 'Liberar')?.click();
    const req = http.expectOne('/api/v1/lesoes/l1/situacao');
    expect(req.request.body).toEqual({ situacao: 'LIBERADA' });
    req.flush(lesao({ situacao: 'LIBERADA', liberadaEm: '2026-12-07' }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Alta registrada');
    expect(botao(el, 'Liberar')).toBeUndefined();
  });

  it('registra tratamento novo', async () => {
    const fixture = await abrir(
      lesao({
        tratamentos: [
          {
            id: 't1',
            protocolo: 'Gelo',
            inicio: '2026-12-01',
            fim: null,
            responsavel: 'Dra. Ana',
          },
        ],
      }),
    );
    const el = fixture.nativeElement as HTMLElement;
    formularioDe(fixture, 0).patchValue({
      protocolo: ' Fisioterapia ',
      responsavel: 'Dr. B',
      inicio: '2026-12-02',
    });
    el.querySelectorAll('form')[0].dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/v1/lesoes/l1/tratamentos');
    expect(req.request.body).toEqual({
      protocolo: 'Fisioterapia',
      responsavel: 'Dr. B',
      inicio: '2026-12-02',
      fim: null,
    });
    req.flush(lesao());
  });

  it('encerra tratamento em andamento com a data de hoje', async () => {
    const fixture = await abrir(
      lesao({
        tratamentos: [
          { id: 't1', protocolo: 'Gelo', inicio: '2026-12-01', fim: null, responsavel: 'Dra. Ana' },
        ],
      }),
    );
    botao(fixture.nativeElement as HTMLElement, 'Encerrar hoje')?.click();
    const req = http.expectOne('/api/v1/tratamentos/t1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.fim).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    req.flush(lesao());
  });
});

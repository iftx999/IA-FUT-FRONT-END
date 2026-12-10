import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OrigemDeDadoResposta, PartidaResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { CLUBE, pagina, partida } from '../calendario/dados-de-teste';
import { CartoesDaPartida } from './cartoes-da-partida';
import { VOLANTE, cartao } from './dados-de-teste';

describe('CartoesDaPartida', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CartoesDaPartida],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    entrarComo('COMISSAO_TECNICA');
  });

  afterEach(() => {
    http
      .match((r) => r.url === '/api/v1/fatos/origens')
      .forEach((r) => !r.cancelled && r.flush([]));
    http.verify();
  });

  async function abrir(
    p: PartidaResposta,
    podeEditar: boolean,
    origens: OrigemDeDadoResposta[] = [],
  ) {
    const fixture = TestBed.createComponent(CartoesDaPartida);
    fixture.componentRef.setInput('partida', p);
    fixture.componentRef.setInput('timeDoClube', CLUBE.time.id);
    fixture.componentRef.setInput('podeEditar', podeEditar);
    fixture.detectChanges();
    http.expectOne(`/api/v1/partidas/${p.id}/cartoes`).flush(pagina([cartao()]));
    const selos = http.expectOne((r) => r.url === '/api/v1/fatos/origens');
    expect(selos.request.params.getAll('item')).toEqual(['k1']);
    selos.flush(origens);
    const doClube = p.mandante.id === CLUBE.time.id || p.visitante.id === CLUBE.time.id;
    if (podeEditar && doClube && (p.situacao === 'ENCERRADA' || p.situacao === 'EM_ANDAMENTO')) {
      http
        .expectOne((r) => r.url === '/api/v1/atletas')
        .flush({
          ...pagina([{ ...VOLANTE, dataNascimento: '2000-01-01', status: 'APTO', ativo: true }]),
        });
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('lista os cartões e, para quem edita, lança um novo', async () => {
    const fixture = await abrir(partida({ situacao: 'ENCERRADA' }), true);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('João Pedro');
    expect(el.textContent).toContain("33'");

    formularioDe(fixture).patchValue({ atletaId: 'a1', tipo: 'VERMELHO', minuto: 80 });
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/v1/partidas/p1/cartoes');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ atletaId: 'a1', tipo: 'VERMELHO', minuto: 80 });
    req.flush(cartao({ id: 'k2', tipo: 'VERMELHO', minuto: 80 }));
    http
      .expectOne((r) => r.url === '/api/v1/partidas/p1/cartoes' && r.method === 'GET')
      .flush(pagina([cartao(), cartao({ id: 'k2', tipo: 'VERMELHO', minuto: 80 })]));
  });

  it('mostra a recusa do back (ex.: atleta já expulso)', async () => {
    const fixture = await abrir(partida({ situacao: 'EM_ANDAMENTO' }), true);
    const el = fixture.nativeElement as HTMLElement;
    formularioDe(fixture).patchValue({ atletaId: 'a1' });
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    http
      .expectOne((r) => r.method === 'POST')
      .flush(
        { detail: 'o atleta já foi expulso nesta partida' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('já foi expulso');
  });

  it('cartão importado mostra o selo de origem, sem URL', async () => {
    const fixture = await abrir(partida({ situacao: 'ENCERRADA' }), false, [
      {
        entidadeId: 'k1',
        tipo: 'CARTAO',
        confianca: 'RUMOR',
        fonte: 'API de teste',
        tipoDeFonte: 'API_ESPORTIVA',
        coletadoEm: '2026-12-08T17:30:00Z',
      },
    ]);
    const selo = (fixture.nativeElement as HTMLElement).querySelector('app-selo-origem');
    expect(selo?.textContent).toContain('Não confirmado');
    expect(selo?.querySelector('[aria-label]')?.getAttribute('aria-label')).toContain(
      'importado de API de teste',
    );
  });

  it('remove um cartão', async () => {
    const fixture = await abrir(partida({ situacao: 'ENCERRADA' }), true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.remover')?.click();
    const req = http.expectOne('/api/v1/cartoes/k1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    http.expectOne('/api/v1/partidas/p1/cartoes').flush(pagina([]));
  });

  it('partida agendada não tem formulário; quem não edita só lê', async () => {
    let fixture = await abrir(partida({ situacao: 'AGENDADA' }), true);
    let el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('em andamento ou encerrada');

    fixture = await abrir(partida({ id: 'p2', situacao: 'ENCERRADA' }), false);
    el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('.remover')).toBeNull();
  });

  it('partida sem o time do clube não aceita cartão', async () => {
    const fixture = await abrir(
      partida({
        situacao: 'ENCERRADA',
        mandante: { id: 'pal', nome: 'Palmeiras', sigla: 'PAL' },
      }),
      true,
    );
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('só nas partidas do clube');
  });
});

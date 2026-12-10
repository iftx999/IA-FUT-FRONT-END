import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CampeonatoNaFonteResposta, VinculoComAFonteResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import ClubePelaFonte from './clube-pela-fonte';
import { periodo } from './rotulos';

const SEM_VINCULO: VinculoComAFonteResposta = { equipeId: null, equipe: null, competicoes: [] };

const CAMPEONATOS: CampeonatoNaFonteResposta[] = [
  {
    id: '71',
    nome: 'Serie A',
    pais: 'Brazil',
    inicio: '2024-04-13',
    fim: '2024-12-08',
    importavel: true,
    motivo: null,
  },
  {
    id: '609',
    nome: 'Cearense - 1',
    pais: 'Brazil',
    inicio: '2024-01-10',
    fim: '2024-04-06',
    importavel: false,
    motivo: 'Tem fases (ex.: semifinal e final) que o importador ainda não entende.',
  },
];

describe('ClubePelaFonte', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ClubePelaFonte],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(vinculo: VinculoComAFonteResposta = SEM_VINCULO) {
    entrarComo('GESTOR');
    const fixture = TestBed.createComponent(ClubePelaFonte);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/v1/clube-pela-fonte')).flush(vinculo);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function clicar(el: HTMLElement, texto: string) {
    const b = [...el.querySelectorAll<HTMLButtonElement>('button')].find((x) =>
      x.textContent?.includes(texto),
    );
    if (!b) throw new Error(`botão ${texto} não encontrado`);
    b.click();
  }

  it('busca a equipe, mostra os campeonatos e só deixa marcar o que dá para importar', async () => {
    const { fixture, el } = await abrir();
    const campo = el.querySelector<HTMLInputElement>('input[name="termo"]')!;
    campo.value = 'Fortaleza';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    clicar(el, 'Buscar');
    http
      .expectOne((r) => r.url.endsWith('/equipes') && r.params.get('nome') === 'Fortaleza')
      .flush([
        { id: '154', nome: 'Fortaleza EC', pais: 'Brazil' },
        { id: '1147', nome: 'Fortaleza FC', pais: 'Colombia' },
      ]);
    fixture.detectChanges();
    expect(el.querySelectorAll('.equipe').length).toBe(2);
    expect(el.textContent).toContain('Confira o país');

    el.querySelector<HTMLButtonElement>('.equipe')!.click();
    const req = http.expectOne((r) => r.url.endsWith('/campeonatos'));
    expect(req.request.params.get('equipeId')).toBe('154');
    req.flush(CAMPEONATOS);
    fixture.detectChanges();

    const itens = el.querySelectorAll('.campeonatos li');
    expect(itens.length).toBe(2);
    expect(itens[0].textContent).toContain('abr a dez de 2024');
    expect(itens[1].classList).toContain('indisponivel');
    expect(itens[1].textContent).toContain('fases');
    const vincular = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('Vincular ao clube'),
    )!;
    expect(vincular.disabled).toBe(true);
  });

  it('vincula os campeonatos marcados e mostra o resultado', async () => {
    const { fixture, el } = await abrir({
      equipeId: '154',
      equipe: 'Fortaleza EC',
      competicoes: [],
    });
    expect(el.textContent).toContain('Fortaleza EC');
    clicar(el, 'Ver campeonatos');
    http.expectOne((r) => r.url.endsWith('/campeonatos')).flush(CAMPEONATOS);
    fixture.detectChanges();

    el.querySelector<HTMLInputElement>('.campeonatos li input[type="checkbox"]')!.click();
    fixture.detectChanges();
    clicar(el, 'Vincular ao clube');
    const post = http.expectOne(
      (r) => r.method === 'POST' && r.url.endsWith('/api/v1/clube-pela-fonte'),
    );
    expect(post.request.body).toEqual({
      equipeId: '154',
      equipe: 'Fortaleza EC',
      temporada: new Date().getFullYear(),
      campeonatos: ['71'],
    });
    post.flush([
      {
        campeonatoId: '71',
        nome: 'Serie A',
        competicaoId: 'c1',
        fonteId: 'f1',
        partidaInicialId: 'p1',
        coletaId: 'k1',
        novo: true,
        aviso: null,
      },
    ]);
    http
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/v1/clube-pela-fonte'))
      .flush({
        equipeId: '154',
        equipe: 'Fortaleza EC',
        competicoes: [{ competicaoId: 'c1', nome: 'Serie A', temporada: 2024, fonteId: 'f1' }],
      });
    fixture.detectChanges();
    expect(el.textContent).toContain('Pronto');
    expect(el.textContent).toContain('primeira coleta');
  });

  it('fonte fora do ar vira aviso legível', async () => {
    const { fixture, el } = await abrir();
    const campo = el.querySelector<HTMLInputElement>('input[name="termo"]')!;
    campo.value = 'Fortaleza';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    clicar(el, 'Buscar');
    http
      .expectOne((r) => r.url.endsWith('/equipes'))
      .flush({ detail: 'x' }, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('não respondeu');
  });

  it('período em português', () => {
    expect(periodo('2024-04-13', '2024-12-08')).toBe('abr a dez de 2024');
    expect(periodo('2024-08-01', '2025-05-30')).toBe('ago de 2024 a mai de 2025');
    expect(periodo(null, '2024-12-08')).toBe('');
  });
});

import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import Competicoes from './competicoes';
import { LIGA, pagina } from './dados-de-teste';

describe('Competicoes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Competicoes],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: Perfil) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(Competicoes);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/competicoes').flush(pagina([LIGA]));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('quem não edita vê só a lista', async () => {
    const fixture = await abrir('ANALISTA');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Brasileirão Série A');
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).not.toContain('Editar');
  });

  it('cadastra sem série e avisa nome repetido na temporada', async () => {
    const fixture = await abrir('GESTOR');
    const el = fixture.nativeElement as HTMLElement;
    formularioDe(fixture).patchValue({
      nome: ' Copa do Brasil ',
      temporada: 2027,
      tipo: 'MATA_MATA',
    });
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne((r) => r.url === '/api/v1/competicoes' && r.method === 'POST');
    expect(req.request.body).toEqual({
      nome: 'Copa do Brasil',
      serie: null,
      temporada: 2027,
      tipo: 'MATA_MATA',
      amarelosParaSuspensao: 3,
      jogosPorVermelho: 1,
      zerarAmarelosNaRodada: null,
    });
    req.flush({ detail: 'Já existe' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Já existe uma competição com esse nome nesta temporada.');
  });

  it('edita a competição escolhida', async () => {
    const fixture = await abrir('COMISSAO_TECNICA');
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.lista button')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Editar competição');
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/competicoes/liga');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.serie).toBe('A');
    // O regulamento salvo vai junto: editar não pode voltar ao padrão.
    expect(req.request.body).toMatchObject({
      amarelosParaSuspensao: 3,
      jogosPorVermelho: 1,
      zerarAmarelosNaRodada: null,
    });
    req.flush(LIGA);
    http
      .expectOne((r) => r.url === '/api/v1/competicoes' && r.method === 'GET')
      .flush(pagina([LIGA]));
  });

  it('salva o regulamento disciplinar da competição', async () => {
    const fixture = await abrir('GESTOR');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('3 amarelos suspendem');
    formularioDe(fixture).patchValue({
      nome: 'Copa do Brasil',
      tipo: 'MATA_MATA',
      amarelosParaSuspensao: 2,
      jogosPorVermelho: 2,
      zerarAmarelosNaRodada: 5,
    });
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne((r) => r.url === '/api/v1/competicoes' && r.method === 'POST');
    expect(req.request.body).toMatchObject({
      amarelosParaSuspensao: 2,
      jogosPorVermelho: 2,
      zerarAmarelosNaRodada: 5,
    });
    req.flush(LIGA);
    http
      .expectOne((r) => r.url === '/api/v1/competicoes' && r.method === 'GET')
      .flush(pagina([LIGA]));
  });

  it('não envia regulamento fora dos limites', async () => {
    const fixture = await abrir('GESTOR');
    formularioDe(fixture).patchValue({ nome: 'Copa', amarelosParaSuspensao: 0 });
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
    http.expectNone((r) => r.method === 'POST');
  });
});

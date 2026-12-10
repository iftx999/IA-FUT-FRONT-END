import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { LIGA, pagina } from '../calendario/dados-de-teste';
import { VOLANTE, ZAGUEIRO, situacao } from './dados-de-teste';
import Disciplina from './disciplina';

describe('Disciplina', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Disciplina],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir() {
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(Disciplina);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/competicoes').flush(pagina([LIGA]));
    const req = http.expectOne((r) => r.url === '/api/v1/disciplina');
    expect(req.request.params.has('competicaoId')).toBe(false);
    req.flush(
      pagina([
        situacao({ atleta: ZAGUEIRO, estado: 'SUSPENSO', vermelhos: 1, jogosDeSuspensao: 2 }),
        situacao({ atleta: VOLANTE, estado: 'PENDURADO', amarelos: 2, amarelosAcumulados: 2 }),
      ]),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('separa suspensos e pendurados e soma os cartões', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;

    const kpis = [...el.querySelectorAll('.kpi strong')].map((k) => k.textContent?.trim());
    expect(kpis).toEqual(['1', '1', '2', '1']);
    const suspensos = el.querySelector('[aria-labelledby=titulo-suspensos]')?.textContent;
    expect(suspensos).toContain('Caio Lima');
    expect(suspensos).toContain('2 jogos');
    const pendurados = el.querySelector('[aria-labelledby=titulo-pendurados]')?.textContent;
    expect(pendurados).toContain('João Pedro');
    expect(pendurados).toContain('2/3');
    expect(el.querySelectorAll('.lista li.PENDURADO .marca.cheia').length).toBe(2);
  });

  it('filtra por competição', async () => {
    const fixture = await abrir();
    (fixture.componentInstance as unknown as { filtrar(id: string): void }).filtrar('liga');
    const req = http.expectOne((r) => r.url === '/api/v1/disciplina');
    expect(req.request.params.get('competicaoId')).toBe('liga');
    req.flush(pagina([]));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum cartão');
  });
});

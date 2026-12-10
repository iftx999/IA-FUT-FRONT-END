import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import RegrasDaTabela from './regras-da-tabela';
import { COMPETICOES } from './dados-de-teste';

describe('RegrasDaTabela', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RegrasDaTabela],
      providers: [
        ...providersDeTeste(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ competicao: 'c1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir() {
    entrarComo('GESTOR');
    const fixture = TestBed.createComponent(RegrasDaTabela);
    fixture.detectChanges();
    http.expectOne('/api/v1/competicoes/c1').flush(COMPETICOES[0]);
    http.expectOne('/api/v1/competicoes/c1/regras-classificacao').flush({
      criterios: [
        { criterio: 'VITORIAS', rotulo: 'Vitórias' },
        { criterio: 'SALDO_DE_GOLS', rotulo: 'Saldo de gols' },
      ],
      zonas: [],
      disponiveis: [
        { criterio: 'VITORIAS', rotulo: 'Vitórias' },
        { criterio: 'SALDO_DE_GOLS', rotulo: 'Saldo de gols' },
        { criterio: 'CONFRONTO_DIRETO', rotulo: 'Confronto direto' },
      ],
      padrao: ['VITORIAS', 'SALDO_DE_GOLS'],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('reordena critérios, cria zona e salva', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button[aria-label="Subir Saldo de gols"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.criterios li .nome')?.textContent).toBe('Saldo de gols');

    const novaZona = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nova zona'),
    ) as HTMLButtonElement;
    novaZona.click();
    fixture.detectChanges();
    const nome = el.querySelector('.nome-zona input') as HTMLInputElement;
    nome.value = 'Acesso';
    nome.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (
      Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Salvar regras'),
      ) as HTMLButtonElement
    ).click();
    const req = http.expectOne('/api/v1/competicoes/c1/regras-classificacao');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      criterios: ['SALDO_DE_GOLS', 'VITORIAS'],
      zonas: [{ inicio: 1, fim: 1, nome: 'Acesso', cor: 'PRINCIPAL' }],
    });
  });

  it('não salva zona sem nome', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    (
      Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Nova zona'),
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    (
      Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Salvar regras'),
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('precisa de nome');
  });
});

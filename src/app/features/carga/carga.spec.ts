import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { pagina } from '../calendario/dados-de-teste';
import Carga from './carga';
import { CAIO, resumo } from './dados-de-teste';

describe('Carga', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Carga],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: 'PREPARACAO_FISICA' | 'COMISSAO_TECNICA') {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(Carga);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/carga/resumo');
    req.flush(pagina([CAIO, resumo()]));
    http.expectOne('/api/v1/fadiga').flush({
      referencia: '2026-12-08',
      regrasSugeridas: false,
      atletas: [
        {
          atletaId: 'a1',
          nivel: 'ALTA',
          motivos: ['3 jogos em 7 dias (limite: 3)'],
          pendencias: [],
        },
        { atletaId: 'a2', nivel: 'BAIXA', motivos: ['Abaixo dos limites'], pendencias: [] },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, req, el: fixture.nativeElement as HTMLElement };
  }

  it('mostra o resumo do período, ordenado pela carga, com totais', async () => {
    const { req, el } = await abrir('PREPARACAO_FISICA');
    expect(req.request.params.get('de')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const linhas = Array.from(el.querySelectorAll('.linha:not(.cabeca) .quem')).map((q) =>
      q.textContent?.trim(),
    );
    expect(linhas[0]).toContain('João Pedro');
    expect(linhas[1]).toContain('Caio Lima');
    const kpis = Array.from(el.querySelectorAll('.kpi strong')).map((k) => k.textContent?.trim());
    expect(kpis).toEqual(['1.260', '3', '170', '1']);
    expect(el.textContent).toContain('há 2 dias');
    // Selo de fadiga só para média e alta, com o motivo.
    const selos = el.querySelectorAll('.selo-fadiga');
    expect(selos).toHaveLength(1);
    expect(selos[0].textContent?.trim()).toBe('Fadiga alta');
    expect(selos[0].getAttribute('title')).toBe('Fadiga alta: 3 jogos em 7 dias (limite: 3)');
    expect(el.querySelector('a[href="/carga/fadiga"]')).not.toBeNull();
    // Preparação física abre o detalhe do atleta.
    expect(el.querySelector('a[href="/carga/atletas/a1"]')).not.toBeNull();
  });

  it('reordena pelo nome e troca o período', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    el.querySelector<HTMLButtonElement>('.cabeca button')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.linha:not(.cabeca) .quem')?.textContent).toContain('Caio Lima');

    const botoes = el.querySelectorAll<HTMLButtonElement>('mat-button-toggle button');
    botoes[2].click();
    const req = http.expectOne((r) => r.url === '/api/v1/carga/resumo');
    const de = new Date(req.request.params.get('de')!);
    const ate = new Date(req.request.params.get('ate')!);
    expect((ate.getTime() - de.getTime()) / 86_400_000).toBe(27);
    req.flush(pagina([]));
  });

  it('comissão técnica só lê: sem lançar, importar nem detalhe', async () => {
    const { el } = await abrir('COMISSAO_TECNICA');
    expect(el.textContent).not.toContain('Lançar treino');
    expect(el.textContent).not.toContain('Importar planilha');
    expect(el.querySelector('a[href^="/carga/atletas"]')).toBeNull();
  });

  it('lança treino em grupo com valores do grupo e ajuste por atleta', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    Array.from(el.querySelectorAll<HTMLButtonElement>('.controles button'))
      .find((b) => b.textContent?.includes('Lançar treino'))
      ?.click();
    fixture.detectChanges();

    const form = formularioDe(fixture);
    form.patchValue({ data: '2026-12-07', sessao: 2, minutos: 75, carga: 450, pse: 6 });
    // Linhas em ordem alfabética: Caio (0) e João (1).
    form.patchValue({
      linhas: [{ selecionado: true, carga: 300 }, { selecionado: true }],
    });
    el.querySelector('app-lancamento-de-treino form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/cargas');
    expect(req.request.body).toEqual({
      data: '2026-12-07',
      sessao: 2,
      atletas: [
        { atletaId: 'a2', minutos: 75, carga: 300, pse: 6 },
        { atletaId: 'a1', minutos: 75, carga: 450, pse: 6 },
      ],
    });
    req.flush([]);
    http.expectOne((r) => r.url === '/api/v1/carga/resumo').flush(pagina([CAIO, resumo()]));
  });

  it('não lança sem atleta marcado nem sem carga', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    Array.from(el.querySelectorAll<HTMLButtonElement>('.controles button'))
      .find((b) => b.textContent?.includes('Lançar treino'))
      ?.click();
    fixture.detectChanges();
    const enviar = () => {
      el.querySelector('app-lancamento-de-treino form')?.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      return el.querySelector('app-lancamento-de-treino [role=alert]')?.textContent;
    };
    expect(enviar()).toContain('Marque ao menos um atleta');
    formularioDe(fixture).patchValue({ minutos: 60, linhas: [{ selecionado: true }] });
    expect(enviar()).toContain('Informe minutos e carga');
  });

  it('importa a planilha e lista os erros por linha', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    Array.from(el.querySelectorAll<HTMLButtonElement>('.controles button'))
      .find((b) => b.textContent?.includes('Importar planilha'))
      ?.click();
    fixture.detectChanges();

    const entrada = el.querySelector<HTMLInputElement>(
      'app-importacao-de-planilha input[type=file]',
    )!;
    const arquivo = new File(['atleta;data;minutos;carga\n'], 'carga.csv', { type: 'text/csv' });
    Object.defineProperty(entrada, 'files', { value: [arquivo] });
    entrada.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    Array.from(el.querySelectorAll<HTMLButtonElement>('app-importacao-de-planilha button'))
      .find((b) => b.textContent?.trim() === 'Importar')
      ?.click();

    const req = http.expectOne('/api/v1/cargas/importacao');
    expect(req.request.body instanceof FormData).toBe(true);
    req.flush({ importadas: 4, erros: [{ linha: 3, mensagem: 'atleta "X" não encontrado' }] });
    http.expectOne((r) => r.url === '/api/v1/carga/resumo').flush(pagina([CAIO, resumo()]));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.resultado')?.textContent).toContain('4 linha(s) importada(s)');
    expect(el.querySelector('.erros tbody')?.textContent).toContain('não encontrado');
  });
});

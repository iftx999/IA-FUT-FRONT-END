import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogoDeFontesResposta, FonteDadosResposta } from '../../api/models';
import { Perfil } from '../../core/auth/perfis';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import CatalogoDeFontes from './catalogo-de-fontes';
import { descreverHorarios, horasParaMinutos, site } from './rotulos';

function catalogo(parcial: Partial<CatalogoDeFontesResposta> = {}): CatalogoDeFontesResposta {
  return {
    quemAdiciona: 'GESTOR_E_ANALISTA',
    podeAdicionar: true,
    tipos: [
      {
        tipo: 'OFICIAL',
        pesoPadrao: 0.95,
        modoPadrao: 'ALIMENTA_RELATORIO',
        modoFixoNaCriacao: false,
      },
      {
        tipo: 'API_ESPORTIVA',
        pesoPadrao: 0.9,
        modoPadrao: 'ALIMENTA_RELATORIO',
        modoFixoNaCriacao: false,
      },
      {
        tipo: 'ESTATISTICA_ABERTA',
        pesoPadrao: 0.6,
        modoPadrao: 'ALIMENTA_RELATORIO',
        modoFixoNaCriacao: false,
      },
      { tipo: 'IMPRENSA', pesoPadrao: 0.4, modoPadrao: 'SO_ALERTAR', modoFixoNaCriacao: true },
      {
        tipo: 'DEFINIDA_PELO_CLUBE',
        pesoPadrao: 0.5,
        modoPadrao: 'SO_ALERTAR',
        modoFixoNaCriacao: false,
      },
    ],
    conectores: [
      {
        codigo: 'api-football',
        descricao: 'API-Football',
        exigeUrl: true,
        exemploDeUrl: 'https://v3/x',
      },
      {
        codigo: 'rss',
        descricao: 'Feed RSS ou Atom',
        exigeUrl: true,
        exemploDeUrl: 'https://ex.com/rss',
      },
    ],
    ...parcial,
  };
}

const API: FonteDadosResposta = {
  id: 'f1',
  nome: 'API-Football · Serie A 2024',
  tipo: 'API_ESPORTIVA',
  url: 'https://v3.football.api-sports.io/fixtures?league=71&season=2024',
  conector: 'api-football',
  pesoDeConfianca: 0.9,
  modoDeUso: 'ALIMENTA_RELATORIO',
  ativa: true,
  antecedenciasMin: [-180],
  adicionadaPor: 'Gestor Fortaleza',
  adicionadaEm: '2026-12-09T12:00:00Z',
};

describe('CatalogoDeFontes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CatalogoDeFontes],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: Perfil = 'GESTOR', c = catalogo(), fontes = [API]) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(CatalogoDeFontes);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/v1/fontes/catalogo')).flush(c);
    if (c.podeAdicionar || perfil === 'GESTOR' || perfil === 'ANALISTA') {
      http
        .expectOne((r) => r.url.endsWith('/api/v1/fontes') && r.method === 'GET')
        .flush({
          itens: fontes,
          pagina: 0,
          tamanho: 100,
          totalItens: fontes.length,
          totalPaginas: 1,
        });
    }
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function botao(raiz: HTMLElement, texto: string): HTMLButtonElement {
    const b = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((x) =>
      x.textContent?.includes(texto),
    );
    if (!b) throw new Error(`botão ${texto} não encontrado`);
    return b;
  }

  it('lista as fontes com tipo, modo, peso, horários e quem adicionou', async () => {
    const { el } = await abrir();
    const card = el.querySelector('.fonte')!;
    expect(card.textContent).toContain('API esportiva');
    expect(card.textContent).toContain('Alimenta o relatório');
    expect(card.textContent).toContain('90%');
    expect(card.textContent).toContain('3 h depois');
    expect(card.textContent).toContain('Adicionada por Gestor Fortaleza');
    expect(card.querySelector('.site')?.textContent?.trim()).toBe('v3.football.api-sports.io');
    expect(el.textContent).toContain('1 de 1 ativas');
  });

  it('adiciona feed de imprensa: sem campo de modo, exige a confirmação e manda os horários em minutos', async () => {
    const { fixture, el } = await abrir();
    botao(el, 'Adicionar fonte').click();
    fixture.detectChanges();
    expect(el.textContent).toContain('peso padrão 40%');
    expect(el.textContent).toContain('Imprensa sempre começa só alertando');
    expect(el.querySelector('mat-select[formcontrolname="modo"]')).toBeNull();

    const form = formularioDe(fixture);
    form.patchValue({ nome: 'Jornal', url: 'https://jornal.com/rss' });
    botao(el, 'Adicionar').click();
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'POST');
    expect(el.textContent).toContain('Sem essa confirmação');

    form.patchValue({ direito: true });
    el.querySelector<HTMLFormElement>('.formulario')!.dispatchEvent(new Event('submit'));
    const post = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/v1/fontes'));
    expect(post.request.body).toEqual({
      nome: 'Jornal',
      tipo: 'IMPRENSA',
      conector: 'rss',
      url: 'https://jornal.com/rss',
      pesoDeConfianca: null,
      modoDeUso: null,
      ativa: true,
      antecedenciasMin: [2880, 1440, 120],
      direitoDeColetaConfirmado: true,
    });
    post.flush({
      ...API,
      id: 'f2',
      nome: 'Jornal',
      tipo: 'IMPRENSA',
      conector: 'rss',
      pesoDeConfianca: 0.4,
      modoDeUso: 'SO_ALERTAR',
      antecedenciasMin: [2880, 1440, 120],
    });
    fixture.detectChanges();
    expect(el.querySelectorAll('.fonte').length).toBe(2);
    expect(el.querySelector('.novo')).toBeNull();
  });

  it('URL recusada pelo servidor aparece no formulário', async () => {
    const { fixture, el } = await abrir();
    botao(el, 'Adicionar fonte').click();
    fixture.detectChanges();
    formularioDe(fixture).patchValue({ nome: 'X', url: 'http://192.168.0.1/rss', direito: true });
    el.querySelector<HTMLFormElement>('.formulario')!.dispatchEvent(new Event('submit'));
    http
      .expectOne((r) => r.method === 'POST')
      .flush(
        { detail: 'Endereço interno não é aceito como fonte: use o endereço público.' },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(el.querySelector('.formulario [role="alert"]')?.textContent).toContain('interno');
  });

  it('gestor muda quem adiciona e ajusta peso e modo', async () => {
    const { fixture, el } = await abrir();
    botao(el, 'Só o gestor').click();
    const put = http.expectOne((r) => r.url.endsWith('/fontes/catalogo/quem-adiciona'));
    expect(put.request.body).toEqual({ quemAdiciona: 'SO_GESTOR' });
    put.flush(catalogo({ quemAdiciona: 'SO_GESTOR' }));

    botao(el, 'Ajustar peso e modo').click();
    fixture.detectChanges();
    formularioDe(fixture).patchValue({ peso: 0.7, modo: 'SO_ALERTAR' });
    botao(el, 'Salvar').click();
    const atualizar = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/fontes/f1'));
    expect(atualizar.request.body).toEqual(
      expect.objectContaining({ pesoDeConfianca: 0.7, modoDeUso: 'SO_ALERTAR', nome: API.nome }),
    );
    atualizar.flush({ ...API, pesoDeConfianca: 0.7, modoDeUso: 'SO_ALERTAR' });
    fixture.detectChanges();
    expect(el.querySelector('.fonte')?.textContent).toContain('70%');
    expect(el.querySelector('.fonte')?.textContent).toContain('Só alertar');
  });

  it('analista adiciona e pausa, mas não muda a regra nem o peso', async () => {
    const { el } = await abrir('ANALISTA');
    expect(el.textContent).toContain('Adicionar fonte');
    expect(el.querySelector('.quem .selo')?.textContent).toContain('Gestor e analista');
    expect(el.querySelector('.ajustar')).toBeNull();
    expect(el.querySelector('mat-slide-toggle')).not.toBeNull();
  });

  it('perfil sem acesso pela regra não vê o catálogo', async () => {
    const { el } = await abrir('MEDICO', catalogo({ podeAdicionar: false }));
    expect(el.textContent).toContain('Seu perfil não acessa o catálogo');
    expect(el.textContent).not.toContain('Adicionar fonte');
  });

  it('horários em horas viram minutos', () => {
    expect(horasParaMinutos('48, 24, 2')).toEqual([2880, 1440, 120]);
    expect(horasParaMinutos('1.5; -3')).toEqual([90, -180]);
    expect(horasParaMinutos('24 -3')).toEqual([1440, -180]);
    expect(horasParaMinutos('24, 24')).toBeNull();
    expect(horasParaMinutos('0')).toBeNull();
    expect(horasParaMinutos('abc')).toBeNull();
    expect(descreverHorarios([2880, 1440, -180])).toBe('48 h e 24 h antes, 3 h depois');
    expect(site(null)).toBe('Sem URL');
  });
});

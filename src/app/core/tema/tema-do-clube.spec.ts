import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { providersDeTeste } from '../../../testing/autenticacao';
import { TemaDoClube } from './tema-do-clube';
import { ModoDeCor } from './modo-de-cor';

describe('TemaDoClube', () => {
  let tema: TemaDoClube;
  let http: HttpTestingController;
  const raiz = document.documentElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: providersDeTeste() });
    tema = TestBed.inject(TemaDoClube);
    http = TestBed.inject(HttpTestingController);
    raiz.style.setProperty('--status-critico', '#b3261e');
    raiz.style.setProperty('--cartao-amarelo', '#f5c518');
  });

  afterEach(() => {
    tema.limpar();
    raiz.style.removeProperty('--status-critico');
    raiz.style.removeProperty('--cartao-amarelo');
    http.verify();
  });

  it('escreve as cores do clube na raiz e não toca nas cores de status', () => {
    tema.aplicar({ corPrimaria: '#C62828', corSecundaria: '#FFD600', escudoAtualizadoEm: null });
    expect(raiz.style.getPropertyValue('--clube-primaria')).toBe('#C62828');
    expect(raiz.style.getPropertyValue('--clube-secundaria')).toBe('#FFD600');
    expect(raiz.style.getPropertyValue('--mat-sys-primary')).toContain('light-dark(');
    expect(raiz.style.getPropertyValue('--gf-gramado')).not.toBe('');
    expect(raiz.style.getPropertyValue('--status-critico')).toBe('#b3261e');
    expect(raiz.style.getPropertyValue('--cartao-amarelo')).toBe('#f5c518');
  });

  it('sem cor primária volta à identidade padrão', () => {
    tema.aplicar({ corPrimaria: '#C62828', corSecundaria: null, escudoAtualizadoEm: null });
    tema.aplicar({ corPrimaria: null, corSecundaria: null, escudoAtualizadoEm: null });
    expect(raiz.style.getPropertyValue('--clube-primaria')).toBe('');
    expect(raiz.style.getPropertyValue('--mat-sys-primary')).toBe('');
  });

  it('carrega o escudo como blob só quando a versão muda', () => {
    const criar = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:escudo');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clube = {
      corPrimaria: null,
      corSecundaria: null,
      escudoAtualizadoEm: '2026-12-01T10:00:00Z',
    };
    tema.aplicar(clube);
    const req = http.expectOne('/api/v1/clube/escudo');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['png'], { type: 'image/png' }));
    expect(tema.escudo()).toBe('blob:escudo');

    tema.aplicar(clube);
    http.expectNone('/api/v1/clube/escudo');
    expect(criar).toHaveBeenCalledTimes(1);

    tema.aplicar({ ...clube, escudoAtualizadoEm: null });
    expect(tema.escudo()).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('ModoDeCor', () => {
  afterEach(() => {
    localStorage.removeItem('gf.modo');
    document.documentElement.classList.remove('tema-escuro');
  });

  it('alterna claro, escuro e sistema e guarda a escolha', () => {
    localStorage.setItem('gf.modo', 'claro');
    TestBed.configureTestingModule({});
    const modo = TestBed.inject(ModoDeCor);
    expect(document.documentElement.classList.contains('tema-escuro')).toBe(false);
    modo.alternar();
    expect(modo.modo()).toBe('escuro');
    expect(document.documentElement.classList.contains('tema-escuro')).toBe(true);
    expect(localStorage.getItem('gf.modo')).toBe('escuro');
    modo.alternar();
    expect(modo.modo()).toBe('sistema');
  });
});

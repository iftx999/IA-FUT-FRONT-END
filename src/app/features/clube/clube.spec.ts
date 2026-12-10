import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ClubeResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import Clube from './clube';

const CLUBE: ClubeResposta = {
  id: 'c1',
  nome: 'Clube Local',
  serie: 'A',
  time: { id: 't1', nome: 'Clube Local', sigla: 'LOC' },
  corPrimaria: null,
  corSecundaria: null,
  escudoAtualizadoEm: null,
};

describe('Clube', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Clube],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    entrarComo('GESTOR');
  });

  afterEach(() => {
    // O painel de acesso ao relatório (T028) carrega a regra sozinho: tem spec próprio.
    http
      .match('/api/v1/relatorios/acesso')
      .forEach((r) => r.flush({ sempre: [], liberaveis: [], perfisLiberados: [] }));
    http.verify();
  });

  async function renderizar() {
    const fixture = TestBed.createComponent(Clube);
    fixture.detectChanges();
    http.expectOne('/api/v1/clube').flush(CLUBE);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('carrega e mostra os dados do clube', async () => {
    const { el } = await renderizar();
    expect(el.querySelector<HTMLInputElement>('#nome')?.value).toBe('Clube Local');
    expect(el.textContent).toContain('LOC');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
  });

  it('envia nome sem espaços nas pontas e a série escolhida', async () => {
    const { fixture, el } = await renderizar();
    const nome = el.querySelector<HTMLInputElement>('#nome');
    if (!nome) throw new Error('campo nome ausente');
    nome.value = '  Novo Nome  ';
    nome.dispatchEvent(new Event('input'));
    formularioDe(fixture).controls['serie'].setValue('B');
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/clube');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ nome: 'Novo Nome', serie: 'B' });
    req.flush({ ...CLUBE, nome: 'Novo Nome', serie: 'B' });
  });

  it('não envia nome vazio', async () => {
    const { el } = await renderizar();
    const nome = el.querySelector<HTMLInputElement>('#nome');
    if (!nome) throw new Error('campo nome ausente');
    nome.value = '   ';
    nome.dispatchEvent(new Event('input'));
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    http.expectNone('/api/v1/clube');
  });

  it('salva as cores normalizadas e aplica o tema', async () => {
    const { fixture, el } = await renderizar();
    const form = formularioDe(fixture, 1);
    form.controls['corPrimaria'].setValue('c62828');
    form.controls['corPrimaria'].markAsDirty();
    form.controls['corSecundaria'].setValue('#ffd600');
    fixture.detectChanges();
    el.querySelectorAll('form')[1].dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/clube/cores');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ corPrimaria: '#C62828', corSecundaria: '#FFD600' });
    req.flush({ ...CLUBE, corPrimaria: '#C62828', corSecundaria: '#FFD600' });
    expect(document.documentElement.style.getPropertyValue('--clube-primaria')).toBe('#C62828');
    document.documentElement.removeAttribute('style');
  });

  it('avisa quando a cor primária não tem contraste e mostra a prévia', async () => {
    const { fixture, el } = await renderizar();
    formularioDe(fixture, 1).controls['corPrimaria'].setValue('#FFEB3B');
    fixture.detectChanges();
    expect(el.querySelector('.aviso-contraste')?.textContent).toContain('tom mais escuro');
    const previa = el.querySelector<HTMLElement>('[data-testid=previa]');
    expect(previa?.getAttribute('style')).toContain('--clube-primaria: #FFEB3B');
    expect(previa?.getAttribute('style')).not.toContain('--status-');
  });

  it('recusa escudo de tipo ou tamanho errado antes de enviar', async () => {
    const { fixture, el } = await renderizar();
    const entrada = el.querySelector<HTMLInputElement>('#arquivo-escudo');
    if (!entrada) throw new Error('campo do escudo ausente');
    const escolher = (arquivo: File) => {
      Object.defineProperty(entrada, 'files', { value: [arquivo], configurable: true });
      entrada.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    escolher(new File(['gif'], 'escudo.gif', { type: 'image/gif' }));
    expect(el.querySelector('.erro')?.textContent).toContain('PNG, JPEG ou WebP');
    escolher(new File([new Uint8Array(600 * 1024)], 'grande.png', { type: 'image/png' }));
    expect(el.querySelector('.erro')?.textContent).toContain('512 KB');
    http.expectNone('/api/v1/clube/escudo');
  });

  it('envia o escudo e mostra o erro do servidor', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const { fixture, el } = await renderizar();
    const entrada = el.querySelector<HTMLInputElement>('#arquivo-escudo');
    if (!entrada) throw new Error('campo do escudo ausente');
    Object.defineProperty(entrada, 'files', {
      value: [new File(['png'], 'escudo.png', { type: 'image/png' })],
    });
    entrada.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelector<HTMLImageElement>('img.escudo')?.src).toBe('blob:local');
    const salvar = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Salvar escudo'),
    );
    salvar?.click();
    const req = http.expectOne('/api/v1/clube/escudo');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBeInstanceOf(FormData);
    req.flush(
      { detail: 'o escudo precisa ser uma imagem PNG, JPEG ou WebP' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(el.querySelector('.erro')?.textContent).toContain('precisa ser uma imagem');
    vi.restoreAllMocks();
  });

  it('quem não é gestor vê as cores sem poder editar', async () => {
    entrarComo('ANALISTA');
    const { el } = await renderizar();
    expect(el.querySelector('#arquivo-escudo')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#corPrimaria')?.readOnly).toBe(true);
    expect(el.textContent).not.toContain('Salvar cores');
  });
});

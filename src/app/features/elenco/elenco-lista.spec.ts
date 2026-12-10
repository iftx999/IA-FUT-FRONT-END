import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PaginaRespostaAtletaResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import ElencoLista from './elenco-lista';

const PAGINA: PaginaRespostaAtletaResposta = {
  itens: [
    {
      id: 'a1',
      nome: 'Álvaro Gonçalves',
      posicao: 'ZAGUEIRO',
      dataNascimento: '2000-01-01',
      status: 'APTO',
      ativo: true,
    },
  ],
  pagina: 0,
  tamanho: 20,
  totalItens: 1,
  totalPaginas: 1,
};

describe('ElencoLista', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ElencoLista],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  async function renderizar(perfil: Perfil) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(ElencoLista);
    fixture.detectChanges();
    http.expectOne((r) => r.params.get('tamanho') === '100').flush(PAGINA);
    const req = http.expectOne(
      (r) => r.url === '/api/v1/atletas' && r.params.get('tamanho') === '20',
    );
    expect(req.request.params.get('ativo')).toBe('true');
    expect(req.request.params.get('pagina')).toBe('0');
    req.flush(PAGINA);
    await fixture.whenStable();
    return fixture;
  }

  it('lista os atletas com posição e status legíveis', async () => {
    const el = (await renderizar('MEDICO')).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Álvaro Gonçalves');
    expect(el.querySelector('.col-posicao + td, td.col-posicao')?.textContent).toContain(
      'Zagueiro',
    );
    expect(el.querySelector('.camisa')?.textContent).toContain('ZAG');
    expect(el.querySelector('tbody app-selo-status')?.textContent).toContain('Apto');
    expect(el.querySelector('app-resumo-elenco')?.textContent).toContain('Aptos');
  });

  it('só o GESTOR vê o botão de novo atleta', async () => {
    const medico = (await renderizar('MEDICO')).nativeElement as HTMLElement;
    expect(medico.querySelector('a[href="/elenco/novo"]')).toBeNull();
  });

  it('mostra o botão de novo atleta para o GESTOR', async () => {
    const gestor = (await renderizar('GESTOR')).nativeElement as HTMLElement;
    expect(gestor.querySelector('a[href="/elenco/novo"]')).not.toBeNull();
  });

  it('filtros viram parâmetros da consulta, voltando à primeira página', async () => {
    const fixture = await renderizar('COMISSAO_TECNICA');
    vi.useFakeTimers();
    const el = fixture.nativeElement as HTMLElement;

    const nome = el.querySelector<HTMLInputElement>('input[type=search]');
    if (!nome) throw new Error('campo de busca ausente');
    nome.value = ' joao ';
    nome.dispatchEvent(new Event('input'));
    formularioDe(fixture).controls['posicao'].setValue('VOLANTE');
    vi.advanceTimersByTime(300);

    const req = http.expectOne((r) => r.url === '/api/v1/atletas');
    expect(req.request.params.get('nome')).toBe('joao');
    expect(req.request.params.get('posicao')).toBe('VOLANTE');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.get('pagina')).toBe('0');
    req.flush(PAGINA);
  });
});

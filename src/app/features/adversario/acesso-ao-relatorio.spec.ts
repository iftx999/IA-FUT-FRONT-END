import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { AcessoAoRelatorio } from './acesso-ao-relatorio';

describe('AcessoAoRelatorio', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AcessoAoRelatorio], providers: providersDeTeste() });
    http = TestBed.inject(HttpTestingController);
    entrarComo('GESTOR');
  });

  afterEach(() => http.verify());

  it('gestor libera o médico e salva só os perfis liberáveis', async () => {
    const fixture = TestBed.createComponent(AcessoAoRelatorio);
    fixture.detectChanges();
    http.expectOne('/api/v1/relatorios/acesso').flush({
      sempre: ['GESTOR', 'COMISSAO_TECNICA', 'ANALISTA'],
      liberaveis: ['PREPARACAO_FISICA', 'MEDICO'],
      perfisLiberados: [],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.explicacao')?.textContent).toContain('leem sempre');
    const caixas = el.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(caixas).toHaveLength(2);
    const salvar = el.querySelector<HTMLButtonElement>('.acoes button')!;
    expect(salvar.disabled).toBe(true);

    caixas[1].click();
    fixture.detectChanges();
    salvar.click();
    const pedido = http.expectOne('/api/v1/relatorios/acesso');
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({ perfisLiberados: ['MEDICO'] });
    pedido.flush({
      sempre: ['GESTOR', 'COMISSAO_TECNICA', 'ANALISTA'],
      liberaveis: ['PREPARACAO_FISICA', 'MEDICO'],
      perfisLiberados: ['MEDICO'],
    });
  });
});

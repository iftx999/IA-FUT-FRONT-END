import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import DepartamentoMedico from './departamento-medico';
import { lesao, pagina } from './dados-de-teste';

describe('DepartamentoMedico', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DepartamentoMedico],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir() {
    entrarComo('MEDICO');
    const fixture = TestBed.createComponent(DepartamentoMedico);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/lesoes');
    expect(req.request.params.has('situacao')).toBe(false);
    req.flush(
      pagina([
        lesao(),
        lesao({
          id: 'l2',
          atleta: { id: 'a2', nome: 'Caio', posicao: 'ZAGUEIRO' },
          situacao: 'EM_RETORNO',
          previsaoRetorno: null,
        }),
      ]),
    );
    http
      .expectOne((r) => r.url === '/api/v1/atletas')
      .flush(
        pagina([
          {
            id: 'a1',
            nome: 'João Pedro',
            posicao: 'VOLANTE',
            dataNascimento: '2000-01-01',
            status: 'APTO',
            ativo: true,
          },
        ]),
      );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('lista as lesões em aberto com resumo', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Lesão muscular grau 1');
    const kpis = [...el.querySelectorAll('.kpi strong')].map((k) => k.textContent?.trim());
    expect(kpis).toEqual(['1', '1', '1']);
    expect(el.textContent).toContain('Sem previsão');
  });

  it('mostra as liberadas ao trocar a visão', async () => {
    const fixture = await abrir();
    (fixture.componentInstance as unknown as { mudarVisao(v: string): void }).mudarVisao(
      'LIBERADAS',
    );
    const req = http.expectOne((r) => r.url === '/api/v1/lesoes');
    expect(req.request.params.getAll('situacao')).toEqual(['LIBERADA']);
    req.flush(pagina([]));
  });

  it('registra lesão e abre o detalhe', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await abrir();
    formularioDe(fixture).patchValue({
      atletaId: 'a1',
      tipo: ' Entorse no tornozelo ',
      data: '2026-12-05',
      previsaoRetorno: '',
    });
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/v1/atletas/a1/lesoes');
    expect(req.request.body).toEqual({
      tipo: 'Entorse no tornozelo',
      data: '2026-12-05',
      previsaoRetorno: null,
    });
    req.flush(lesao({ id: 'nova' }));
    expect(navegar).toHaveBeenCalledWith(['/departamento-medico/lesoes', 'nova']);
  });

  it('não envia previsão anterior à lesão', async () => {
    const fixture = await abrir();
    formularioDe(fixture).patchValue({
      atletaId: 'a1',
      tipo: 'Entorse',
      data: '2026-12-05',
      previsaoRetorno: '2026-12-01',
    });
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectNone('/api/v1/atletas/a1/lesoes');
    expect(el.querySelector('[role=alert]')?.textContent).toContain('previsão de retorno');
  });
});

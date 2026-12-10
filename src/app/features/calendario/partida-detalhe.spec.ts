import { PartidaResposta } from '../../api/models';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import { CLUBE, LIGA, pagina, partida } from './dados-de-teste';
import PartidaDetalhe from './partida-detalhe';

describe('PartidaDetalhe', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PartidaDetalhe],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Buscas de times feitas pelos seletores (sugestões iniciais).
    http.match((r) => r.url === '/api/v1/times').forEach((r) => r.flush(pagina([])));
    // Cartões da partida (coberto em cartoes-da-partida.spec.ts).
    http.match((r) => r.url.endsWith('/cartoes')).forEach((r) => r.flush(pagina([])));
    http.match((r) => r.url === '/api/v1/atletas').forEach((r) => r.flush(pagina([])));
    // Selos de origem (T014): partidas lançadas à mão não têm.
    http
      .match((r) => r.url === '/api/v1/fatos/origens')
      .forEach((r) => !r.cancelled && r.flush([]));
    // Minutos jogados (coberto em minutos-da-partida.spec.ts).
    http
      .match((r) => r.url.endsWith('/minutos'))
      .forEach(
        (r) =>
          r.request.method === 'GET' && r.flush(null, { status: 404, statusText: 'Not Found' }),
      );
    http.verify();
  });

  async function abrir(perfil: Perfil, id?: string, extra: Partial<PartidaResposta> = {}) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(PartidaDetalhe);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    http.expectOne('/api/v1/clube').flush(CLUBE);
    http.expectOne((r) => r.url === '/api/v1/competicoes').flush(pagina([LIGA]));
    if (id) http.expectOne('/api/v1/partidas/' + id).flush(partida({ id, ...extra }));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('perfil sem permissão só lê: nada editável e nenhum botão de salvar', async () => {
    const fixture = await abrir('MEDICO', 'p1');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent).toContain('Clube Local × Flamengo');
    expect(formularioDe(fixture, 0).disabled).toBe(true);
    expect(formularioDe(fixture, 1).disabled).toBe(true);
    expect(el.querySelector('button[type=submit]')).toBeNull();
    expect(el.querySelector('.passo')).toBeNull();
  });

  it('resultado lançado à mão aparece marcado como lançamento manual', async () => {
    const fixture = await abrir('GESTOR', 'p1', {
      situacao: 'ENCERRADA',
      golsMandante: 1,
      golsVisitante: 0,
      resultadoManual: true,
    });
    const el = fixture.nativeElement as HTMLElement;
    const marca = el.querySelector('.lancamento-manual');
    expect(marca?.textContent?.trim()).toBe('Lançamento manual');
    expect(marca?.getAttribute('title')).toContain('Não é dado oficial');
    expect(el.querySelector('app-selo-origem')).toBeNull();
  });

  it('encerrar envia situação e placar; adiar envia sem placar', async () => {
    const fixture = await abrir('COMISSAO_TECNICA', 'p1');
    const resultado = formularioDe(fixture, 1);
    const el = fixture.nativeElement as HTMLElement;

    resultado.controls['situacao'].setValue('ENCERRADA');
    fixture.detectChanges();
    el.querySelectorAll<HTMLButtonElement>('.passo')[1].click(); // +1 mandante
    el.querySelectorAll<HTMLButtonElement>('.passo')[1].click();
    el.querySelectorAll<HTMLButtonElement>('.passo')[3].click(); // +1 visitante
    el.querySelectorAll('form')[1].dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/partidas/p1/resultado');
    expect(req.request.body).toEqual({ situacao: 'ENCERRADA', golsMandante: 2, golsVisitante: 1 });
    req.flush(partida({ situacao: 'ENCERRADA', golsMandante: 2, golsVisitante: 1 }));
    await fixture.whenStable();

    resultado.controls['situacao'].setValue('ADIADA');
    resultado.markAsDirty();
    el.querySelectorAll('form')[1].dispatchEvent(new Event('submit'));
    expect(http.expectOne('/api/v1/partidas/p1/resultado').request.body).toEqual({
      situacao: 'ADIADA',
      golsMandante: null,
      golsVisitante: null,
    });
  });

  it('lança partida com o horário de Brasília e o time do clube como mandante', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await abrir('GESTOR');
    const form = formularioDe(fixture, 0);

    expect(form.controls['mandante'].value).toEqual(CLUBE.time);
    expect(form.controls['competicaoId'].value).toBe(LIGA.id);
    form.patchValue({
      rodada: 7,
      data: '2027-04-18',
      hora: '16:00',
      visitante: { id: 'fla', nome: 'Flamengo', sigla: 'FLA' },
    });
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/partidas');
    expect(req.request.body).toEqual({
      competicaoId: LIGA.id,
      rodada: 7,
      descricaoRodada: undefined,
      dataHora: '2027-04-18T16:00:00-03:00',
      mandanteId: 'nosso',
      visitanteId: 'fla',
    });
    req.flush(partida({ id: 'nova' }));
    expect(navegar).toHaveBeenCalledWith(['/calendario/partidas', 'nova']);
  });

  it('não envia partida com o mesmo time dos dois lados', async () => {
    const fixture = await abrir('GESTOR');
    formularioDe(fixture, 0).patchValue({
      data: '2027-04-18',
      hora: '16:00',
      visitante: CLUBE.time,
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    http.expectNone('/api/v1/partidas');
    expect(el.textContent).toContain('times diferentes');
  });
});

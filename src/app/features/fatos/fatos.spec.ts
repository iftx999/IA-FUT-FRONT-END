import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FatoDetalheResposta, FatoVerificadoResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import Fatos from './fatos';

function fato(extra: Partial<FatoVerificadoResposta> = {}): FatoVerificadoResposta {
  return {
    id: 'f1',
    tipo: 'RESULTADO',
    confianca: 'RUMOR',
    descricao: 'Grêmio 2 x 1 São Paulo',
    valor: { mandante: 'Grêmio', visitante: 'São Paulo', golsMandante: '2', golsVisitante: '1' },
    chaveExterna: 'jogo-1001',
    fonte: { id: 's1', nome: 'API de teste', tipo: 'API_ESPORTIVA' },
    url: 'https://fonte.teste/rodada',
    coletadoEm: '2026-12-08T17:30:00Z',
    coletaId: 'c2',
    partidaId: 'p1',
    entidadeId: 'p1',
    times: [
      { id: 't1', nome: 'Grêmio' },
      { id: 't2', nome: 'São Paulo' },
    ],
    registradoEm: '2026-12-07T10:00:00Z',
    atualizadoEm: '2026-12-08T17:30:00Z',
    situacao: 'VIGENTE',
    selo: 'NAO_CONFIRMADO',
    fontesIndependentes: 1,
    pesoDaFonte: 0.5,
    reavaliar: false,
    ...extra,
  };
}

const pagina = <T>(itens: T[]) => ({
  itens,
  pagina: 0,
  tamanho: 20,
  totalItens: itens.length,
  totalPaginas: 1,
});

describe('Fatos', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Fatos],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    itens = [
      fato(),
      fato({ id: 'f2', tipo: 'CARTAO', confianca: 'OFICIAL', descricao: 'Amarelo para João' }),
    ],
  ) {
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(Fatos);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/fatos').flush(pagina(itens));
    http
      .expectOne((r) => r.url === '/api/v1/times')
      .flush(pagina([{ id: 't1', nome: 'Grêmio', sigla: 'GRE' }]));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('lista os fatos com tipo, fonte e selo de confiança', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;
    const linhas = el.querySelectorAll('.fatos > li');
    expect(linhas).toHaveLength(2);
    expect(linhas[0].textContent).toContain('Grêmio 2 x 1 São Paulo');
    expect(linhas[0].textContent).toContain('API de teste');
    expect(linhas[0].querySelector('.confianca')?.textContent?.trim()).toBe('Não confirmado');
    expect(linhas[1].querySelector('.confianca')?.textContent?.trim()).toBe('Oficial');
  });

  it('abre o fato com o valor da fonte e as coletas que o trouxeram', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.fato')!.click();
    fixture.detectChanges();
    const detalhe: FatoDetalheResposta = {
      fato: fato(),
      coletas: [
        {
          id: 'c2',
          status: 'CONCLUIDA',
          iniciadaEm: '2026-12-08T17:29:00Z',
          concluidaEm: '2026-12-08T17:30:00Z',
          tipoDeConteudo: 'application/json',
          url: 'https://fonte.teste/rodada',
          hashDoConteudo: 'a'.repeat(64),
        },
        {
          id: 'c1',
          status: 'CONCLUIDA',
          iniciadaEm: '2026-12-07T10:00:00Z',
          concluidaEm: '2026-12-07T10:00:05Z',
          tipoDeConteudo: 'application/json',
          url: null,
          hashDoConteudo: 'b'.repeat(64),
        },
      ],
      historico: [],
      relacionados: [],
    };
    http.expectOne('/api/v1/fatos/f1').flush(detalhe);
    await fixture.whenStable();
    fixture.detectChanges();
    const painel = el.querySelector('.detalhe')!;
    expect(painel.textContent).toContain('Gols do mandante');
    expect(painel.textContent).toContain('https://fonte.teste/rodada');
    const coletas = painel.querySelectorAll('.coletas li');
    expect(coletas).toHaveLength(2);
    expect(coletas[0].classList).toContain('atual');
    expect(painel.querySelector('a')?.getAttribute('href')).toBe('/calendario/partidas/p1');
  });

  it('filtra por tipo e confiança', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance as unknown as {
      filtros: { patchValue(v: object): void };
    };
    c.filtros.patchValue({ tipo: 'CARTAO', confianca: 'OFICIAL', de: '2026-12-01' });
    await new Promise((r) => setTimeout(r, 200));
    const req = http.expectOne((r) => r.url === '/api/v1/fatos');
    expect(req.request.params.get('tipo')).toBe('CARTAO');
    expect(req.request.params.get('confianca')).toBe('OFICIAL');
    expect(req.request.params.get('de')).toBe('2026-12-01');
    expect(req.request.params.has('timeId')).toBe(false);
    req.flush(pagina([]));
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhum fato com esses filtros',
    );
  });

  it('marca na lista o fato em conflito e o que precisa de reavaliação', async () => {
    const el = (
      await abrir([fato({ situacao: 'EM_CONFLITO' }), fato({ id: 'f2', reavaliar: true })])
    ).nativeElement as HTMLElement;
    const linhas = el.querySelectorAll('.fatos > li');
    expect(linhas[0].querySelector('.critico')?.textContent?.trim()).toBe('Em conflito');
    expect(linhas[1].textContent).toContain('Reavaliar');
    expect(linhas[1].textContent).not.toContain('Em conflito');
  });

  it('mostra no detalhe a situação, as outras fontes e o histórico', async () => {
    const fixture = await abrir([fato({ situacao: 'EM_CONFLITO', fontesIndependentes: 2 })]);
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.fato')!.click();
    fixture.detectChanges();
    http.expectOne('/api/v1/fatos/f1').flush({
      fato: fato({ situacao: 'EM_CONFLITO' }),
      coletas: [],
      relacionados: [
        fato({
          id: 'f9',
          situacao: 'EM_CONFLITO',
          descricao: 'Grêmio 1 x 1 São Paulo',
          fonte: { id: 's2', nome: 'Site do clube', tipo: 'IMPRENSA' },
        }),
      ],
      historico: [
        {
          evento: 'REGISTRADO',
          ocorridoEm: '2026-12-07T10:00:00Z',
          detalhe: 'Uma só origem',
          confianca: 'RUMOR',
          situacao: 'VIGENTE',
        },
        {
          evento: 'REAVALIADO',
          ocorridoEm: '2026-12-08T17:30:00Z',
          detalhe: 'Fontes dizem coisas opostas',
          confianca: 'RUMOR',
          situacao: 'EM_CONFLITO',
        },
      ],
    } satisfies FatoDetalheResposta);
    await fixture.whenStable();
    fixture.detectChanges();
    const painel = el.querySelector('.detalhe')!;
    expect(painel.textContent).toContain('Fontes dizem coisas opostas: confira antes de usar');
    expect(painel.textContent).toContain('Sustentado por 2 origens independentes');
    expect(painel.querySelector('.relacionados')?.textContent).toContain('Site do clube');
    const historico = painel.querySelectorAll('.historico li');
    expect(historico).toHaveLength(2);
    expect(historico[1].classList).toContain('atual');
    expect(historico[1].textContent).toContain('Reavaliado');
  });

  it('filtra por situação', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance as unknown as {
      filtros: { patchValue(v: object): void };
    };
    c.filtros.patchValue({ situacao: 'EM_CONFLITO' });
    await new Promise((r) => setTimeout(r, 200));
    const req = http.expectOne((r) => r.url === '/api/v1/fatos');
    expect(req.request.params.get('situacao')).toBe('EM_CONFLITO');
    req.flush(pagina([]));
  });
});

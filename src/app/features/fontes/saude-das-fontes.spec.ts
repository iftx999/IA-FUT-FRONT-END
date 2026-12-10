import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AcaoNaColetaResposta,
  ColetaResposta,
  ConflitoEmRevisaoResposta,
  DivergenciaDeTabelaResposta,
  SaudeDaFonteResposta,
} from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import SaudeDasFontes from './saude-das-fontes';

function fonte(extra: Partial<SaudeDaFonteResposta> = {}): SaudeDaFonteResposta {
  return {
    id: 's1',
    nome: 'API esportiva',
    tipo: 'API_ESPORTIVA',
    conector: 'teste',
    status: 'ATIVA',
    ultimaComSucesso: '2026-12-08T10:00:00Z',
    ultimaColeta: '2026-12-08T10:00:00Z',
    ultimoErro: null,
    proximaColeta: '2026-12-09T10:00:00Z',
    coletasRecentes: 4,
    falhasRecentes: 1,
    taxaDeFalha: 0.25,
    tempoMedioMs: 850,
    bytesRecentes: 20480,
    janelaDias: 7,
    ...extra,
  };
}

function coleta(extra: Partial<ColetaResposta> = {}): ColetaResposta {
  return {
    id: 'c1',
    fonteId: 's2',
    partidaId: 'p1',
    antecedenciaMin: 120,
    status: 'FALHOU',
    tentativas: 3,
    iniciadaEm: '2026-12-08T10:00:00Z',
    concluidaEm: '2026-12-08T10:00:05Z',
    urlDeOrigem: null,
    hashDoConteudo: null,
    tipoDeConteudo: null,
    erro: 'IllegalStateException: fora do ar',
    reexecucaoDe: null,
    ...extra,
  };
}

const conflito: ConflitoEmRevisaoResposta = {
  id: 'k1',
  partidaId: 'p1',
  partida: 'Clube x Rival, 06/12',
  dado: 'placar',
  valores: [
    { fonte: 'API esportiva', valor: '2 x 1' },
    { fonte: 'Tabela oficial', valor: '2 x 2' },
  ],
  situacao: 'PENDENTE',
  ocorridoEm: '2026-12-08T11:00:00Z',
  valorEscolhido: null,
  resolvidoEm: null,
};

const acao: AcaoNaColetaResposta = {
  id: 'a1',
  usuarioId: 'u1',
  usuario: 'Ana Analista',
  tipo: 'PAUSAR_FONTE',
  alvoId: 's1',
  descricao: 'Pausou a fonte API esportiva',
  feitaEm: '2026-12-08T12:00:00Z',
};

const divergencia: DivergenciaDeTabelaResposta = {
  id: 'd1',
  competicaoId: 'c1',
  competicao: 'Brasileirão 2026',
  fonte: 'Tabela oficial',
  detectadaEm: '2026-12-08T11:00:00Z',
  diferencas: [
    {
      timeId: 't1',
      time: 'Clube Local',
      posicaoCalculada: 2,
      pontosCalculados: 3,
      jogosCalculados: 1,
      posicaoOficial: 1,
      pontosOficiais: 4,
      jogosOficiais: 2,
    },
    {
      timeId: 't2',
      time: 'Santos',
      posicaoCalculada: null,
      pontosCalculados: null,
      jogosCalculados: null,
      posicaoOficial: 5,
      pontosOficiais: 0,
      jogosOficiais: 1,
    },
  ],
};

const pagina = <T>(itens: T[]) => ({
  itens,
  pagina: 0,
  tamanho: 20,
  totalItens: itens.length,
  totalPaginas: 1,
});

describe('SaudeDasFontes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SaudeDasFontes],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    conflitos: ConflitoEmRevisaoResposta[] = [conflito],
    divergencias: DivergenciaDeTabelaResposta[] = [],
  ) {
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(SaudeDasFontes);
    fixture.detectChanges();
    http.expectOne('/api/v1/painel-de-fontes').flush([
      fonte({
        id: 's2',
        nome: 'Tabela oficial',
        status: 'COM_FALHA',
        ultimoErro: 'IllegalStateException: fora do ar',
        taxaDeFalha: 1,
      }),
      fonte(),
      fonte({ id: 's3', nome: 'Pausada', status: 'DESATIVADA', proximaColeta: null }),
    ]);
    http.expectOne((r) => r.url === '/api/v1/conflitos').flush(pagina(conflitos));
    http.expectOne((r) => r.url === '/api/v1/divergencias-de-tabela').flush(pagina(divergencias));
    http.expectOne((r) => r.url === '/api/v1/importacao/revisao').flush(pagina([]));
    http.expectOne((r) => r.url === '/api/v1/painel-de-fontes/historico').flush(pagina([acao]));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra cada fonte com status, erro, taxa de falha e o resumo', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;
    const cartoes = el.querySelectorAll('.fonte');
    expect(cartoes).toHaveLength(3);
    expect(cartoes[0].querySelector('.status')?.textContent?.trim()).toBe('Com falha');
    expect(cartoes[0].querySelector('.erro-coleta')?.textContent).toContain('fora do ar');
    expect(cartoes[1].textContent).toContain('25%');
    expect(cartoes[1].textContent).toContain('1 de 4');
    expect(cartoes[2].querySelector('.status')?.textContent?.trim()).toBe('Pausada');
    expect(cartoes[2].querySelector('.alternar')?.textContent?.trim()).toBe('Ativar');
    const resumo = el.querySelector('.resumo')!.textContent!.replace(/\s+/g, ' ');
    expect(resumo).toContain('1 ativa ');
    expect(resumo).toContain('1 com falha');
    expect(resumo).toContain('1 para revisar');
    expect(el.querySelector('.acoes')?.textContent).toContain('Ana Analista');
  });

  it('pausa a fonte e recarrega o painel e o histórico', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelectorAll<HTMLButtonElement>('.fonte')[1]
      .querySelector<HTMLButtonElement>('.alternar')!
      .click();
    const req = http.expectOne('/api/v1/fontes/s1/situacao');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ ativa: false });
    req.flush({});
    http.expectOne('/api/v1/painel-de-fontes').flush([fonte({ status: 'DESATIVADA' })]);
    http.expectOne((r) => r.url === '/api/v1/painel-de-fontes/historico').flush(pagina([acao]));
  });

  it('abre as coletas da fonte e pede para coletar de novo', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    const cartao = el.querySelectorAll<HTMLElement>('.fonte')[0];
    cartao.querySelector<HTMLButtonElement>('footer button')!.click();
    http
      .expectOne((r) => r.url === '/api/v1/coletas' && r.params.get('fonteId') === 's2')
      .flush(pagina([coleta()]));
    fixture.detectChanges();
    const item = cartao.querySelector('.coletas li')!;
    expect(item.textContent).toContain('2 h antes do jogo');
    item.querySelector<HTMLButtonElement>('button')!.click();
    const req = http.expectOne('/api/v1/coletas/c1/reexecutar');
    expect(req.request.method).toBe('POST');
    req.flush(coleta({ id: 'c9', status: 'EM_ANDAMENTO', erro: null, reexecucaoDe: 'c1' }));
    http.expectOne((r) => r.url === '/api/v1/painel-de-fontes/historico').flush(pagina([]));
    fixture.detectChanges();
    expect(cartao.querySelector('.coletas li')!.textContent).toContain('refeita à mão');
  });

  it('resolve o conflito escolhendo a fonte certa', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    const botoes = el.querySelectorAll<HTMLButtonElement>('.conflito .valor');
    expect(botoes).toHaveLength(2);
    botoes[1].click();
    const req = http.expectOne('/api/v1/conflitos/k1/resolver');
    expect(req.request.body).toEqual({ fonte: 'Tabela oficial' });
    req.flush({ ...conflito, situacao: 'RESOLVIDO', valorEscolhido: 'Tabela oficial: 2 x 2' });
    http.expectOne((r) => r.url === '/api/v1/painel-de-fontes/historico').flush(pagina([]));
    fixture.detectChanges();
    expect(el.querySelectorAll('.conflito')).toHaveLength(0);
    expect(el.querySelector('.itens')?.textContent).toContain('Nenhum conflito');
  });

  it('sem conflitos, abre na aba de nomes com o atalho para a revisão', async () => {
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(SaudeDasFontes);
    fixture.detectChanges();
    http.expectOne('/api/v1/painel-de-fontes').flush([]);
    http.expectOne((r) => r.url === '/api/v1/conflitos').flush(pagina([]));
    http.expectOne((r) => r.url === '/api/v1/divergencias-de-tabela').flush(pagina([]));
    http
      .expectOne((r) => r.url === '/api/v1/importacao/revisao')
      .flush({
        ...pagina([
          {
            id: 'n1',
            tipo: 'ATLETA',
            idExterno: 'x1',
            nomeNaFonte: 'Gabriel S.',
            fonte: 'API esportiva',
            fonteId: 's1',
            criadaEm: '2026-12-08T10:00:00Z',
            sugestoes: [],
          },
        ]),
        totalItens: 3,
      });
    http.expectOne((r) => r.url === '/api/v1/painel-de-fontes/historico').flush(pagina([]));
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Nenhuma fonte cadastrada');
    expect(el.querySelector('.itens')?.textContent).toContain('Gabriel S.');
    expect(el.querySelector('a.ir')?.textContent).toContain('Revisar 3 nome(s)');
  });

  it('sem conflitos, abre nas divergências da tabela com calculada e oficial lado a lado', async () => {
    const fixture = await abrir([], [divergencia]);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.resumo')!.textContent!.replace(/\s+/g, ' ')).toContain(
      '1 para revisar',
    );
    const linhas = el.querySelectorAll('.diferencas tbody tr');
    expect(linhas).toHaveLength(2);
    expect(linhas[0].textContent).toContain('2º · 3 pts · 1 j');
    expect(linhas[0].querySelector('.oficial')?.textContent?.trim()).toBe('1º · 4 pts · 2 j');
    expect(linhas[1].textContent).toContain('fora da tabela');
    expect(el.querySelector('.divergencia')?.textContent).toContain(
      'Classificação de Brasileirão 2026',
    );
  });
});

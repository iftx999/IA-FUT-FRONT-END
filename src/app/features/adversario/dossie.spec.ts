import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { pagina, partida } from '../calendario/dados-de-teste';
import { dossie, versao } from './dados-de-teste';
import DossieDoAdversario from './dossie';
import { conversao, faixasDoResultado, media, resumoDasOrigens, saldo } from './rotulos';

describe('DossieDoAdversario', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DossieDoAdversario],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    entrarComo('ANALISTA');
  });

  afterEach(() => http.verify());

  async function abrir(versoes = [versao('d2', 2), versao('d1', 1)]) {
    const fixture = TestBed.createComponent(DossieDoAdversario);
    fixture.componentRef.setInput('id', 'p1');
    fixture.detectChanges();
    http.expectOne('/api/v1/partidas/p1').flush(partida());
    http.expectOne((r) => r.url === '/api/v1/partidas/p1/dossies').flush(pagina(versoes));
    if (versoes.length > 0) {
      http.expectOne('/api/v1/dossies/' + versoes[0].id).flush(dossie());
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('abre a versão mais nova com forma, desempenho, formação e jogadores', async () => {
    const { el } = await abrir();

    expect(el.querySelector('h1')?.textContent).toContain('Flamengo');
    expect(el.querySelector('.faixa')?.textContent).toContain('Versão 2');
    const jogos = [...el.querySelectorAll('.jogos li')].map((li) => li.textContent ?? '');
    expect(jogos).toHaveLength(3);
    expect(jogos[0]).toContain('em casa contra');
    expect(jogos[0]).toContain('Vasco');
    expect(jogos[1]).toContain('fora contra');
    expect(el.querySelector('.forma')?.textContent).toContain('Calculado de 3 partidas e 1 fato');
    const cartoes = [...el.querySelectorAll('.desempenho')];
    expect(cartoes[0].textContent).toContain('1-1-1');
    expect(cartoes[0].textContent).toContain('-1');
    expect(cartoes[0].textContent).toContain('1,33 por jogo');
    expect(cartoes[2].textContent).toContain('Sem dado.');
    expect(cartoes[2].textContent).toContain('como visitante');
    expect(el.querySelector('.desenho')?.textContent).toContain('4-3-3');
    expect(el.querySelector('.variacoes')?.textContent).toContain('4-2-3-1');
    const linha = el.querySelector('tbody tr')?.textContent ?? '';
    expect(linha).toContain('Carlos Mendes');
    expect(linha).toContain('Lesionado');
    expect(linha).toContain('Não confirmado');
    expect(linha).toContain('sem dado');
    expect(el.querySelector('.contagem')?.textContent).toContain('1 desfalque');
  });

  it('bola parada: pênaltis com principal, alternativo e origem; falta e escanteio sem dado', async () => {
    const { el } = await abrir();

    const bola = el.querySelector('.bola-parada');
    expect(bola?.querySelector('.total')?.textContent).toMatch(
      /3\s+cobranças na competição · 2\s+convertidas/,
    );
    const cobradores = [...(bola?.querySelectorAll('.cobradores li') ?? [])].map((li) =>
      [...li.children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' '),
    );
    expect(cobradores).toEqual([
      'Principal Pedro 2 de 2 convertidas',
      'Alternativo Arrascaeta 0 de 1 convertida',
    ]);
    const itens = bola?.querySelectorAll('.item-bola') ?? [];
    expect(itens[0].textContent).toContain('Calculado de 2 partidas e 3 fatos verificados');
    expect(itens[1].textContent).toContain('Sem dado.');
    expect(itens[1].textContent).toContain('cobranças de falta');
    expect(itens[2].textContent).toContain('Sem dado.');
  });

  it('sem versões mostra o convite e gera a primeira', async () => {
    const { fixture, el } = await abrir([]);
    expect(el.querySelector('.vazio h2')?.textContent).toContain('Nenhum dossiê gerado');

    (el.querySelector('.vazio button') as HTMLButtonElement).click();
    const pedido = http.expectOne('/api/v1/partidas/p1/dossies');
    expect(pedido.request.method).toBe('POST');
    pedido.flush(dossie({ id: 'd1', versao: 1 }));
    http.expectOne((r) => r.url === '/api/v1/partidas/p1/dossies').flush(pagina([versao('d1', 1)]));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.vazio')).toBeNull();
    expect(el.querySelector('.faixa')?.textContent).toContain('Versão 1');
  });

  it('gerar de novo mostra a versão nova e mantém as anteriores na lista', async () => {
    const { fixture, el } = await abrir();
    const gerar = [...el.querySelectorAll('.acoes button')].find((b) =>
      b.textContent?.includes('Gerar nova versão'),
    ) as HTMLButtonElement;
    gerar.click();
    http.expectOne('/api/v1/partidas/p1/dossies').flush(dossie({ id: 'd3', versao: 3 }));
    http
      .expectOne((r) => r.url === '/api/v1/partidas/p1/dossies')
      .flush(pagina([versao('d3', 3), versao('d2', 2), versao('d1', 1)]));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.faixa')?.textContent).toContain('Versão 3');
  });

  it('partida de outro clube: mensagem de não encontrada', async () => {
    const fixture = TestBed.createComponent(DossieDoAdversario);
    fixture.componentRef.setInput('id', 'px');
    fixture.detectChanges();
    http.expectOne('/api/v1/partidas/px').flush(null, { status: 404, statusText: 'Not Found' });
    http
      .expectOne((r) => r.url === '/api/v1/partidas/px/dossies')
      .flush(null, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.erro')?.textContent).toContain(
      'Partida não encontrada',
    );
  });
});

describe('rótulos do dossiê', () => {
  it('resume as origens em partidas e fatos', () => {
    expect(resumoDasOrigens([])).toBe('');
    expect(
      resumoDasOrigens([
        { tipo: 'PARTIDA', id: 'a' },
        { tipo: 'FATO', id: 'b' },
        { tipo: 'FATO', id: 'c' },
      ]),
    ).toBe('1 partida e 2 fatos verificados');
  });

  it('saldo com sinal e faixas proporcionais', () => {
    const n = {
      jogos: 4,
      vitorias: 2,
      empates: 1,
      derrotas: 1,
      golsPro: 5,
      golsContra: 3,
      mediaGolsPro: 1.25,
      mediaGolsContra: 0.75,
    };
    expect(saldo(n)).toBe('+2');
    expect(saldo({ ...n, golsPro: 3 })).toBe('0');
    expect(faixasDoResultado(n).map((f) => f.pct)).toEqual([50, 25, 25]);
    expect(media(1)).toBe('1,00');
    expect(conversao({ cobrancas: 3, convertidas: 2 })).toBe('2 de 3');
  });
});

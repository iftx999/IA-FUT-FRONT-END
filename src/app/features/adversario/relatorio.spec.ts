import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { pagina, partida } from '../calendario/dados-de-teste';
import {
  comCruzamento,
  comparacao,
  fontes,
  relatorio,
  versaoDoRelatorio,
} from './dados-de-teste-relatorio';
import RelatorioDoAdversario from './relatorio';

describe('RelatorioDoAdversario', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RelatorioDoAdversario],
      providers: [...providersDeTeste(), provideRouter([{ path: 'acesso-negado', children: [] }])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    opcoes: { versao?: string; perfil?: 'COMISSAO_TECNICA' | 'ANALISTA' | 'MEDICO' } = {},
  ) {
    entrarComo(opcoes.perfil ?? 'COMISSAO_TECNICA');
    const fixture = TestBed.createComponent(RelatorioDoAdversario);
    fixture.componentRef.setInput('id', 'p1');
    fixture.componentRef.setInput('versao', opcoes.versao);
    fixture.detectChanges();
    http.expectOne('/api/v1/partidas/p1').flush(partida());
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  async function carregar(
    fixture: { detectChanges(): void; whenStable(): Promise<unknown> },
    id: string,
  ) {
    http
      .expectOne((r) => r.url === '/api/v1/partidas/p1/relatorios')
      .flush(pagina([versaoDoRelatorio('r2', 2), versaoDoRelatorio('r1', 1)]));
    http.expectOne('/api/v1/relatorios/' + id).flush(relatorio(id, id === 'r2' ? 2 : 1));
    http.expectOne('/api/v1/relatorios/' + id + '/fontes').flush(fontes());
    http.expectOne((r) => r.url === '/api/v1/relatorios/' + id + '/mudancas').flush(comparacao());
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('mostra as seções com selo em cada afirmação e o "sem dado" do sistema', async () => {
    const { fixture, el } = await abrir();
    await carregar(fixture, 'r2');

    expect(el.querySelector('h1')?.textContent).toContain('Flamengo');
    const secoes = [...el.querySelectorAll('.secao')];
    expect(secoes.map((s) => s.querySelector('h2')?.textContent?.trim())).toEqual([
      'Cartões',
      'Lesões e desfalques',
      'Possíveis escalações',
      'Como joga',
    ]);
    expect(secoes[0].querySelector('.sem-dado')?.textContent).toContain(
      'Pendurados do adversário: sem dado.',
    );
    const afirmacoes = el.querySelectorAll('.afirmacoes li');
    expect(afirmacoes).toHaveLength(3);
    afirmacoes.forEach((a) =>
      expect(a.querySelector('app-selo-da-afirmacao button')).not.toBeNull(),
    );
    expect(el.querySelector('.faixa')?.textContent).toContain('3 afirmações');
    expect(el.querySelector('.faixa')?.textContent).toContain('1 ponto sem dado');
  });

  it('o que mudou: lista por seção e destaca só as afirmações que mudaram', async () => {
    const { fixture, el } = await abrir();
    await carregar(fixture, 'r2');

    const painel = el.querySelector('.mudancas')!;
    expect(painel.querySelector('h2')?.textContent).toContain('desde a versão 1');
    expect(el.querySelectorAll('.afirmacoes li.destaque')).toHaveLength(0);

    const botoes = painel.querySelectorAll('mat-button-toggle button');
    (botoes[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    const itens = [...painel.querySelectorAll('.lista-mudancas li')];
    expect(itens.map((li) => li.querySelector('.tipo')?.textContent)).toEqual([
      'Novo',
      'Saiu',
      'Mudou',
    ]);
    expect(itens[2].querySelector('.antes')?.textContent).toContain('4-3-3');
    expect(itens[2].textContent).toContain('Não confirmado → Imprensa');
    const destacadas = [...el.querySelectorAll('.afirmacoes li.destaque')];
    expect(destacadas).toHaveLength(1);
    expect(destacadas[0].textContent).toContain('4-4-2');
    expect(el.querySelector('.sem-dado li.destaque')?.textContent).toContain('Pendurados');
  });

  it('abre a versão do link da notificação e exporta pelo PDF do navegador', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { fixture, el } = await abrir({ versao: 'r1' });
    await carregar(fixture, 'r1');

    expect(el.querySelector('.faixa')?.textContent).toContain('Versão 1');
    const exportar = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Exportar PDF'),
    )!;
    exportar.click();
    expect(imprimir).toHaveBeenCalled();
    // No PDF, as fontes vão numeradas no fim, com a URL.
    const notas = [...el.querySelectorAll('.notas li')].map((li) => li.textContent ?? '');
    expect(notas[0]).toContain('https://jornal.teste/materia/1');
    expect(el.querySelector('.afirmacoes sup')?.textContent).toBe('[1]');
  });

  async function abrirCruzamento(perfil: 'COMISSAO_TECNICA' | 'ANALISTA', descartes: unknown[]) {
    const { fixture, el } = await abrir({ perfil });
    http
      .expectOne((r) => r.url === '/api/v1/partidas/p1/relatorios')
      .flush(pagina([versaoDoRelatorio('r2', 2)]));
    http.expectOne('/api/v1/relatorios/r2').flush(comCruzamento());
    http
      .expectOne('/api/v1/relatorios/r2/fontes')
      .flush({ ...fontes(), atletas: [{ id: 'a1', nome: 'Marcos Lima' }] });
    http.expectOne((r) => r.url === '/api/v1/relatorios/r2/mudancas').flush(comparacao());
    http.expectOne('/api/v1/relatorios/r2/descartes').flush({ descartes });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el, cruzamento: el.querySelector('app-cruzamento') as HTMLElement };
  }

  const descarte = {
    afirmacao: 0,
    motivo: 'JA_CONSIDERADA',
    descartadaPor: 'Comissão Local',
    descartadaEm: '2026-05-10T16:00:00Z',
  };

  it('cruzamento: separa riscos, atenção e vantagens e a comissão descarta com motivo', async () => {
    const { fixture, cruzamento } = await abrirCruzamento('COMISSAO_TECNICA', []);

    const textos = (tipo: string) =>
      [...cruzamento.querySelectorAll(`.grupo.${tipo} li p`)].map((p) =>
        // O número da fonte só aparece no PDF.
        p.firstChild?.textContent?.trim(),
      );
    expect(cruzamento.querySelector('.apoio')?.textContent).toContain('não uma ordem');
    // Cita um risco e uma vantagem: vale o mais sério.
    expect(textos('RISCO')).toEqual(['Sem Marcos Lima, atenção ao lado de Ivo.']);
    expect(textos('VANTAGEM')).toEqual(['Davi pode explorar o lado de Ivo.']);
    expect(cruzamento.querySelector('.grupo.ATENCAO')?.textContent).toContain('Nada que peça');
    expect(cruzamento.querySelectorAll('app-selo-da-afirmacao')).toHaveLength(2);

    const notas = () => fixture.nativeElement.querySelector('.notas').textContent as string;
    expect(notas()).toContain('Marcos Lima');
    cruzamento.querySelector<HTMLButtonElement>('.grupo.RISCO .descartar')!.click();
    fixture.detectChanges();
    const motivo = [...document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]')].find((b) =>
      b.textContent?.includes('Já foi considerada'),
    )!;
    motivo.click();
    const req = http.expectOne('/api/v1/relatorios/r2/descartes/0');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ motivo: 'JA_CONSIDERADA' });
    req.flush({ descartes: [descarte] });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(textos('RISCO')).toEqual([]);
    // No PDF, a fonte que só a descartada citava também sai.
    expect(notas()).not.toContain('Marcos Lima');
    const descartadas = cruzamento.querySelector('.descartadas')!;
    expect(descartadas.textContent).toContain('Já foi considerada · Comissão Local');
    descartadas.querySelector<HTMLButtonElement>('li button')!.click();
    const desfazer = http.expectOne('/api/v1/relatorios/r2/descartes/0');
    expect(desfazer.request.method).toBe('DELETE');
    desfazer.flush({ descartes: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(textos('RISCO')).toHaveLength(1);
  });

  it('cruzamento: o analista vê o que foi descartado, mas não descarta nem desfaz', async () => {
    const { cruzamento } = await abrirCruzamento('ANALISTA', [descarte]);

    expect(cruzamento.querySelector('.descartadas')?.textContent).toContain('Marcos Lima');
    expect(cruzamento.querySelector('.descartar')).toBeNull();
    expect(cruzamento.querySelector('.descartadas button')).toBeNull();
  });

  it('perfil sem acesso não vê o relatório nem o botão de gerar', async () => {
    const { fixture, el } = await abrir({ perfil: 'MEDICO' });
    http
      .expectOne((r) => r.url === '/api/v1/partidas/p1/relatorios')
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('O gestor pode liberar');
    expect(el.textContent).not.toContain('Gerar');
  });
});

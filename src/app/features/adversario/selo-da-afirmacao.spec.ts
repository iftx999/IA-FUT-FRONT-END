import { TestBed } from '@angular/core/testing';
import { fontes } from './dados-de-teste-relatorio';
import { indiceDasFontes } from './relatorio-modelo';
import { SeloDaAfirmacaoComponente } from './selo-da-afirmacao';

describe('SeloDaAfirmacaoComponente', () => {
  function criar(selo: 'CONFIRMADO_OFICIAL' | 'NAO_CONFIRMADO', chaves: string[]) {
    const indice = indiceDasFontes(fontes());
    const fixture = TestBed.createComponent(SeloDaAfirmacaoComponente);
    fixture.componentRef.setInput('selo', selo);
    fixture.componentRef.setInput(
      'rotulo',
      selo === 'NAO_CONFIRMADO' ? 'Não confirmado' : 'Confirmado oficial',
    );
    fixture.componentRef.setInput(
      'fontes',
      chaves.map((c) => indice.get(c)!),
    );
    fixture.detectChanges();
    return fixture;
  }

  it('mostra o selo com a cor fixa do status e um rótulo acessível', () => {
    const botao = criar('NAO_CONFIRMADO', ['FATO:f1']).nativeElement.querySelector('button')!;

    expect(botao.textContent).toContain('Não confirmado');
    expect(botao.classList).toContain('atencao');
    expect(botao.getAttribute('aria-label')).toBe('Não confirmado. Ver de onde veio');
  });

  it('ao clicar, mostra de onde veio: fonte, data, selo de hoje e o link da matéria', async () => {
    const fixture = criar('NAO_CONFIRMADO', ['FATO:f1', 'PARTIDA:p0']);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    const painel = document.querySelector('.menu-de-fontes')!;
    const blocos = [...painel.querySelectorAll('.fonte')].map((b) => b.textContent ?? '');
    expect(blocos).toHaveLength(2);
    expect(blocos[0]).toContain('Jornal A');
    expect(blocos[0]).toContain('Imprensa');
    expect(blocos[0]).toContain('Selo hoje: Não confirmado');
    const link = painel.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('https://jornal.teste/materia/1');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(blocos[1]).toContain('Flamengo 2 × 1 Vasco');
    expect(blocos[1]).toContain('placar das fontes do clube');
  });

  it('sem fontes disponíveis, diz isso em vez de ficar vazio', async () => {
    const fixture = criar('CONFIRMADO_OFICIAL', []);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.querySelector('.menu-de-fontes')?.textContent).toContain(
      'As fontes desta afirmação não estão mais disponíveis.',
    );
  });
});

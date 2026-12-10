import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { CenarioDaTabelaResposta } from '../../api/models';
import { CenarioDaTabela } from './cenario';

const FAIXA = { melhor: 1, pior: 4, exata: true, metodo: 'ENUMERACAO' as const };

const CENARIO: CenarioDaTabelaResposta = {
  competicaoId: 'c1',
  calendarioCompleto: true,
  times: 4,
  jogosCadastrados: 12,
  motivo: null,
  calculo: {
    posicaoAtual: 2,
    pontos: 6,
    pontosMaximos: 9,
    jogosRestantes: 1,
    posicaoFinal: FAIXA,
    proximos: [
      {
        partidaId: 'p1',
        adversario: { id: 't4', nome: 'Dragões', sigla: 'DRA' },
        mandante: false,
        dataHora: '2026-12-20T19:00:00Z',
        adiado: false,
      },
    ],
    metas: [
      {
        zona: { inicio: 1, fim: 1, nome: 'Campeão', cor: 'PRINCIPAL' },
        tipo: 'ALCANCAR',
        limite: 1,
        situacao: 'POSSIVEL',
        semChanceAbaixoDe: 9,
        garantemAPartirDe: null,
      },
      {
        zona: { inicio: 4, fim: 4, nome: 'Rebaixamento', cor: 'PERIGO' },
        tipo: 'EVITAR',
        limite: 3,
        situacao: 'POSSIVEL',
        semChanceAbaixoDe: null,
        garantemAPartirDe: 7,
      },
    ],
    passos: [
      {
        resultados: ['VITORIA'],
        pontos: 9,
        posicaoFinal: { ...FAIXA, pior: 2 },
        situacoes: ['POSSIVEL', 'GARANTIDO'],
      },
      {
        resultados: ['DERROTA', 'DERROTA'],
        pontos: 6,
        posicaoFinal: { ...FAIXA, melhor: 4 },
        situacoes: ['IMPOSSIVEL', 'INDEFINIDO'],
      },
    ],
  },
};

describe('CenarioDaTabela', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CenarioDaTabela],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    resposta: CenarioDaTabelaResposta = CENARIO,
    perfil: 'GESTOR' | 'MEDICO' = 'GESTOR',
  ) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(CenarioDaTabela);
    fixture.componentRef.setInput('competicaoId', 'c1');
    fixture.componentRef.setInput('podeEditar', perfil === 'GESTOR');
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/competicoes/c1/cenario').flush(resposta);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function botao(el: HTMLElement, texto: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(texto));
  }

  it('mostra posição final, metas com os pontos e o efeito dos próximos jogos', async () => {
    const { el } = await abrir();
    expect(el.querySelector('.resumo')?.textContent).toContain('1º a 4º');
    const metas = el.querySelectorAll('.metas li');
    expect(metas[0].textContent).toContain('Ainda possível');
    expect(metas[0].textContent).toContain('Depende também dos outros times');
    expect(metas[0].textContent).toContain('Impossível com menos de 9');
    expect(metas[1].textContent).toContain('Fora da zona Rebaixamento');
    expect(metas[1].textContent).toContain('Garante com 7 pontos');
    const linhas = el.querySelectorAll('tbody tr');
    expect(linhas[0].textContent).toContain('Vencer');
    expect(linhas[0].textContent).toContain('Já garantido');
    expect(linhas[1].textContent).toContain('Perder os dois próximos');
    expect(linhas[1].textContent).toContain('Sem conclusão');
  });

  it('deixa o método visível e não mostra probabilidade', async () => {
    const { el } = await abrir();
    expect(el.querySelector('.metodo')?.textContent).toContain('não é previsão nem probabilidade');
    expect(el.querySelector('.metodo')?.textContent).toContain('foram testados');
    expect(el.textContent).not.toContain('%');
  });

  it('explica a pedido, com as frases do cálculo, e trata a recusa', async () => {
    const { fixture, el } = await abrir();
    botao(el, 'Explicar')!.click();
    http
      .expectOne((r) => r.url === '/api/v1/competicoes/c1/cenario/explicacao')
      .flush({}, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('não bateu com o cálculo');

    botao(el, 'Explicar')!.click();
    http
      .expectOne((r) => r.url === '/api/v1/competicoes/c1/cenario/explicacao')
      .flush({
        paragrafos: [{ texto: 'O time tem 6 pontos.', baseadoEm: ['Está com 6 pontos.'] }],
        modelo: 'simulado',
        versaoPrompt: 'explicar-cenario@v1',
      });
    fixture.detectChanges();
    expect(el.querySelector('.explicacao')?.textContent).toContain('O time tem 6 pontos.');
    expect(el.querySelector('details')?.textContent).toContain('Está com 6 pontos.');
  });

  it('calendário incompleto não afirma nada até o usuário confirmar', async () => {
    const { fixture, el } = await abrir({
      ...CENARIO,
      calendarioCompleto: false,
      motivo: 'CALENDARIO_INCOMPLETO',
    });
    expect(el.querySelector('.metas')).toBeNull();
    botao(el, 'Não falta nenhum jogo')!.click();
    const req = http.expectOne((r) => r.url === '/api/v1/competicoes/c1/cenario');
    expect(req.request.params.get('calendarioConferido')).toBe('true');
    req.flush({ ...CENARIO, calendarioCompleto: false });
    fixture.detectChanges();
    expect(el.querySelector('.aviso.atencao')?.textContent).toContain('12 jogos cadastrados');
    expect(el.querySelector('.metas')).not.toBeNull();
  });

  it('médico vê o cálculo, sem o botão de explicar', async () => {
    const { el } = await abrir(CENARIO, 'MEDICO');
    expect(el.querySelector('.metas')).not.toBeNull();
    expect(botao(el, 'Explicar')).toBeUndefined();
  });

  it('sem zonas, leva às regras da tabela', async () => {
    const { el } = await abrir({
      ...CENARIO,
      calculo: { ...CENARIO.calculo, metas: [], passos: [] },
    });
    expect(el.querySelector('a')?.getAttribute('href')).toContain(
      '/calendario/classificacao/regras',
    );
  });
});

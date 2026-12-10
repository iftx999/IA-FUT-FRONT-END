import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RegrasDeFadigaResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import RegrasDeFadiga from './regras-de-fadiga';
import { fraseDaRegra } from './rotulos';

const SUGESTAO: RegrasDeFadigaResposta['sugestao'] = [
  { tipo: 'MINUTOS_JOGADOS', janelaDias: 7, limite: 270, nivel: 'ALTA', ativa: true },
  { tipo: 'INTERVALO_CURTO', janelaDias: null, limite: 3, nivel: 'MEDIA', ativa: true },
  { tipo: 'CARGA_DE_TREINO', janelaDias: 7, limite: null, nivel: 'ALTA', ativa: false },
];

function config(dados: Partial<RegrasDeFadigaResposta> = {}): RegrasDeFadigaResposta {
  return {
    regras: SUGESTAO,
    sugeridas: true,
    sugestao: SUGESTAO,
    atualizadaEm: null,
    atualizadaPor: null,
    ...dados,
  };
}

describe('RegrasDeFadiga', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RegrasDeFadiga],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: Perfil, resposta = config()) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(RegrasDeFadiga);
    fixture.detectChanges();
    http.expectOne('/api/v1/fadiga/regras').flush(resposta);
    http.expectOne('/api/v1/fadiga').flush({
      referencia: '2026-12-08',
      regrasSugeridas: resposta.sugeridas,
      atletas: [
        { atletaId: 'a1', nivel: 'ALTA', motivos: ['x'], pendencias: [] },
        { atletaId: 'a2', nivel: 'BAIXA', motivos: ['y'], pendencias: [] },
        { atletaId: 'a3', nivel: 'BAIXA', motivos: ['z'], pendencias: [] },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function botao(el: HTMLElement, texto: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(texto),
    );
  }

  it('marca a sugestão para revisão, explica cada regra e conta o elenco por nível', async () => {
    const { el } = await abrir('PREPARACAO_FISICA');
    expect(el.querySelector('.faixa.sugerida')?.textContent).toContain(
      'ainda não revisadas pela preparação física',
    );
    const frases = [...el.querySelectorAll('.frase')].map((f) => f.textContent?.trim());
    expect(frases).toEqual([
      'Fadiga alta com 270 min jogados ou mais em 7 dias',
      'Fadiga média com menos de 3 dias desde o último jogo',
      'Fadiga alta com carga de treino de … ou mais em 7 dias',
    ]);
    const contagem = [...el.querySelectorAll('.contagem li')].map((l) =>
      l.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(contagem).toEqual(['alta1', 'média0', 'baixa2', 'não calculada0']);
    expect(botao(el, 'Adotar estas regras')?.disabled).toBe(false);
  });

  it('muda um limite e salva todas as regras na ordem', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    const limite = el.querySelectorAll<HTMLInputElement>('input[formcontrolname=limite]')[0];
    limite.value = '240';
    limite.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.frase')?.textContent).toContain('240 min');

    botao(el, 'Salvar regras')?.click();
    const req = http.expectOne('/api/v1/fadiga/regras');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      regras: [
        { tipo: 'MINUTOS_JOGADOS', janelaDias: 7, limite: 240, nivel: 'ALTA', ativa: true },
        { tipo: 'INTERVALO_CURTO', janelaDias: undefined, limite: 3, nivel: 'MEDIA', ativa: true },
        { tipo: 'CARGA_DE_TREINO', janelaDias: 7, limite: undefined, nivel: 'ALTA', ativa: false },
      ],
    });
    req.flush(
      config({
        sugeridas: false,
        atualizadaEm: '2026-12-08T12:00:00Z',
        atualizadaPor: 'Preparação Local',
        regras: [{ ...SUGESTAO[0], limite: 240 }, SUGESTAO[1], SUGESTAO[2]],
      }),
    );
    http
      .expectOne('/api/v1/fadiga')
      .flush({ referencia: '2026-12-08', regrasSugeridas: false, atletas: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.faixa.salva')?.textContent).toContain(
      'Preparação Local em 08/12/2026',
    );
  });

  it('não salva regra ativa sem limite', async () => {
    const { fixture, el } = await abrir('GESTOR');
    el.querySelectorAll<HTMLButtonElement>('mat-slide-toggle button')[2].click();
    fixture.detectChanges();
    botao(el, 'Salvar regras')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.erro-regra')?.textContent).toContain('Regra ativa precisa de limite');
    expect(el.querySelector('.erro')?.textContent).toContain('Corrija');
  });

  it('a regra de intervalo não tem janela; adicionar e tirar regras', async () => {
    const { fixture, el } = await abrir('PREPARACAO_FISICA');
    const itens = () => el.querySelectorAll('.regras > li');
    expect(itens()[1].querySelector('input[formcontrolname=janelaDias]')).toBeNull();
    botao(el, 'Adicionar regra')?.click();
    fixture.detectChanges();
    expect(itens()).toHaveLength(4);
    el.querySelector<HTMLButtonElement>('button[aria-label="Tirar regra 1"]')?.click();
    fixture.detectChanges();
    expect(itens()).toHaveLength(3);
    botao(el, 'Restaurar sugestão')?.click();
    fixture.detectChanges();
    expect(itens()).toHaveLength(3);
    expect(el.querySelector('.frase')?.textContent).toContain('270 min');
  });

  it('comissão técnica só lê', async () => {
    const { el } = await abrir('COMISSAO_TECNICA');
    expect(botao(el, 'Salvar')).toBeUndefined();
    expect(botao(el, 'Adicionar regra')).toBeUndefined();
    expect(el.querySelector<HTMLInputElement>('input[formcontrolname=limite]')?.disabled).toBe(
      true,
    );
  });

  it('frase de cada tipo', () => {
    expect(
      fraseDaRegra({ tipo: 'JOGOS_NA_JANELA', janelaDias: 11, limite: 4, nivel: 'ALTA' }),
    ).toBe('Fadiga alta com 4 jogos ou mais em 11 dias');
    expect(
      fraseDaRegra({ tipo: 'CARGA_DE_TREINO', janelaDias: 1, limite: 2450.5, nivel: 'MEDIA' }),
    ).toBe('Fadiga média com carga de treino de 2.450,5 ou mais em 1 dia');
  });
});

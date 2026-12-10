import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { providersDeTeste } from '../../../testing/autenticacao';
import { EscalacaoProvavel, textoDoUso, textoDosCartoes } from './adversario-em-campo';
import { escalacaoProvavel } from './dados-de-teste-adversario';
import { EscalacaoDoAdversario } from './escalacao-do-adversario';

const URL = '/api/v1/partidas/p1/escalacao-provavel';

describe('EscalacaoDoAdversario', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EscalacaoDoAdversario],
      providers: providersDeTeste(),
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function criar() {
    const fixture = TestBed.createComponent(EscalacaoDoAdversario);
    fixture.componentRef.setInput('partidaId', 'p1');
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function abrir(e: EscalacaoProvavel) {
    const { fixture, el } = criar();
    http.expectOne(URL).flush(e);
    fixture.detectChanges();
    return { fixture, el };
  }

  it('mostra os 11 no campo e na lista, cada um com o selo certo', () => {
    const e = escalacaoProvavel();
    e.titulares[0] = {
      ...e.titulares[0],
      selo: 'CONFIRMADO_OFICIAL',
      rotuloDoSelo: 'Confirmado oficial',
    };
    e.titulares[1] = { ...e.titulares[1], selo: 'IMPRENSA', rotuloDoSelo: 'Imprensa' };
    const { el } = abrir(e);

    const lugares = [...el.querySelectorAll('.lugar')];
    expect(lugares).toHaveLength(11);
    expect(lugares[0].getAttribute('aria-label')).toBe('GOL: Rival 1. Confirmado oficial');
    expect(lugares[0].querySelector('.nome')?.classList).toContain('bom');
    expect(lugares[1].querySelector('.nome')?.classList).toContain('neutro');
    expect(lugares[2].querySelector('.nome')?.classList).toContain('atencao');
    const selos = [...el.querySelectorAll('.titulares app-selo-da-afirmacao')].map((s) =>
      s.textContent?.trim(),
    );
    expect(selos.slice(0, 3)).toEqual(['Confirmado oficial', 'Imprensa', 'Não confirmado']);
    expect(el.textContent).toContain('última escalação na formação mais usada');
  });

  it('sem escalação nas fontes mostra sem dado e nenhum jogador', () => {
    const { el } = abrir(
      escalacaoProvavel({
        base: null,
        formacao: null,
        semDado: 'Nenhuma fonte trouxe a escalação',
        titulares: [],
        reservas: [],
        ultimoJogo: null,
      }),
    );
    expect(el.querySelector('.sem-dado-no-campo')?.textContent).toContain('Sem dado');
    expect(el.querySelector('.sem-dado-no-campo')?.textContent).toContain('Nenhuma fonte trouxe');
    expect(el.querySelectorAll('.lugar')).toHaveLength(0);
  });

  it('tocar no jogador mostra status, cartões e fadiga sem dado', () => {
    const e = escalacaoProvavel();
    e.titulares[5] = {
      ...e.titulares[5],
      status: 'PENDURADO',
      seloDoStatus: 'NAO_CONFIRMADO',
      cartoes: { amarelosAcumulados: 2, jogosDeSuspensao: 0, pendurado: true },
    };
    const { fixture, el } = abrir(e);
    expect(el.querySelectorAll('.lugar')[5].querySelector('.amarelos')?.textContent).toBe('2');

    el.querySelectorAll<HTMLButtonElement>('.lugar')[5].click();
    fixture.detectChanges();
    const cartao = el.querySelector('.cartao')?.textContent ?? '';
    expect(cartao).toContain('Rival 6');
    expect(cartao).toContain('Pendurado · Não confirmado');
    expect(cartao).toContain('2 amarelos acumulados, pendurado');
    expect(cartao).toMatch(/Fadiga\s*Sem dado/);
  });

  it('vaga em aberto, quem está fora e a comparação com o último jogo', () => {
    const e = escalacaoProvavel({
      fora: [
        {
          nome: 'Rival 1',
          status: 'LESIONADO',
          selo: 'IMPRENSA',
          rotuloDoSelo: 'Imprensa',
          titularNoUltimoJogo: true,
          origens: [],
        },
      ],
      ultimoJogo: {
        partidaId: 'p0',
        dataHora: '2027-04-10T19:00:00Z',
        formacao: '4-3-3',
        entraram: [],
        sairam: ['Rival 1'],
      },
    });
    e.titulares[0] = {
      ...e.titulares[0],
      nome: null,
      observacao: 'Rival 1 está lesionado; sem dado de quem entra',
    };
    const { el } = abrir(e);
    expect(el.querySelector('.lugar .vago')).not.toBeNull();
    expect(el.querySelector('.titulares')?.textContent).toContain('sem dado de quem entra');
    expect(el.querySelector('.fora')?.textContent).toContain('Lesionado');
    expect(el.querySelector('.mudancas')?.textContent).toContain('Rival 1');
  });

  it('sem formação publicada, ninguém ganha lugar no campo', () => {
    const { el } = abrir(escalacaoProvavel({ formacao: null }));
    expect(el.querySelectorAll('.lugar')).toHaveLength(0);
    expect(el.textContent).toContain('Formação: sem dado.');
    expect(el.querySelectorAll('.titulares li')).toHaveLength(11);
  });

  it('403 explica quem libera; outro erro deixa tentar de novo', () => {
    const { fixture, el } = criar();
    http.expectOne(URL).flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(el.textContent).toContain('O gestor libera em Clube');
    expect(el.querySelector('button')).toBeNull();

    const outro = criar();
    http.expectOne(URL).flush(null, { status: 500, statusText: 'Erro' });
    outro.fixture.detectChanges();
    outro.el.querySelector<HTMLButtonElement>('button')!.click();
    outro.fixture.detectChanges();
    http.expectOne(URL).flush(escalacaoProvavel());
    outro.fixture.detectChanges();
    expect(outro.el.querySelectorAll('.lugar')).toHaveLength(11);
  });

  it('textos de cartões e de histórico', () => {
    expect(textoDosCartoes({ cartoes: null })).toBe('Sem dado');
    expect(
      textoDosCartoes({
        cartoes: { amarelosAcumulados: 0, jogosDeSuspensao: 0, pendurado: false },
      }),
    ).toBe('Nenhum amarelo acumulado');
    expect(textoDoUso({ jogosComoTitular: 0, jogosComEscalacao: 0 })).toBe('');
    expect(textoDoUso({ jogosComoTitular: 3, jogosComEscalacao: 5 })).toBe(
      'Titular em 3 dos últimos 5 jogos com escalação',
    );
  });
});

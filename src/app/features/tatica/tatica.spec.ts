import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AtletaResposta, EscalacaoResposta, FormacaoResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import { pagina, partida } from '../calendario/dados-de-teste';
import { escalacaoProvavel } from './dados-de-teste-adversario';
import Tatica from './tatica';

const FORMACAO: FormacaoResposta = {
  codigo: '4-3-3',
  nome: '4-3-3',
  vagas: Array.from({ length: 11 }, (_, i) => ({
    rotulo: i === 0 ? 'GOL' : `V${i}`,
    x: 50,
    y: i * 9,
  })),
};

function atleta(i: number, status: AtletaResposta['status'] = 'APTO'): AtletaResposta {
  return {
    id: `a${i}`,
    nome: `Atleta ${String(i).padStart(2, '0')}`,
    posicao: 'MEIO_CAMPO',
    dataNascimento: '2000-01-01',
    status,
    ativo: true,
  };
}

const ELENCO = [
  atleta(0, 'PENDURADO'),
  atleta(1, 'SUSPENSO'),
  ...Array.from({ length: 11 }, (_, i) => atleta(i + 2)),
];

function escalacao(partidaId: string, ids: number[]): EscalacaoResposta {
  return {
    partidaId,
    formacao: '4-3-3',
    titulares: ids.map((i) => ({ id: `a${i}`, nome: `Atleta ${i}`, posicao: 'MEIO_CAMPO' })),
    reservas: [],
    versao: 'A',
    principal: true,
    posicoes: [],
    setas: [],
    atualizadaEm: '2027-04-10T12:00:00Z',
  };
}

describe('Tatica', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Tatica],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    perfil: Perfil,
    anterior: EscalacaoResposta | null = null,
    versoes: EscalacaoResposta[] = [],
  ) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(Tatica);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/formacoes').flush(pagina([FORMACAO]));
    http.expectOne((r) => r.url === '/api/v1/atletas').flush(pagina(ELENCO));
    http.expectOne((r) => r.url === '/api/v1/partidas').flush(pagina([partida()]));
    http.expectOne('/api/v1/partidas/p1').flush(partida());
    http
      .expectOne('/api/v1/partidas/p1/escalacao')
      .flush({ atual: versoes[0] ?? null, anterior, versoes, maximoReservas: 12, maximoSetas: 2 });
    http
      .expectOne((r) => r.url === '/api/v1/disciplina')
      .flush(
        pagina([
          {
            atleta: { id: 'a0', nome: 'Atleta 00', posicao: 'MEIO_CAMPO' },
            amarelosAcumulados: 2,
          },
        ]),
      );
    const fadiga = http.expectOne((r) => r.url === '/api/v1/fadiga');
    expect(fadiga.request.params.get('data')).toBe('2027-04-18');
    fadiga.flush({
      referencia: '2027-04-18',
      regrasSugeridas: true,
      atletas: [
        {
          atletaId: 'a2',
          nivel: 'ALTA',
          motivos: ['3 jogos em 7 dias (limite: 3)'],
          pendencias: [],
        },
        {
          atletaId: 'a3',
          nivel: 'MEDIA',
          motivos: ['180 min jogados em 7 dias (limite: 180)'],
          pendencias: [],
        },
        { atletaId: 'a4', nivel: 'BAIXA', motivos: ['Abaixo dos limites: 0 min'], pendencias: [] },
      ],
    });
    if (anterior) {
      http.expectOne(`/api/v1/partidas/${anterior.partidaId}`).flush(partida({ id: 'p0' }));
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function linha(el: HTMLElement, nome: string): HTMLButtonElement {
    return [...el.querySelectorAll<HTMLButtonElement>('button.linha')].find((b) =>
      b.textContent?.includes(nome),
    )!;
  }

  function vagaLivre(el: HTMLElement): HTMLButtonElement {
    return el.querySelector<HTMLButtonElement>('app-campo-tatico button.livre')!;
  }

  it('mostra o anel de fadiga de cada atleta e avisa a fadiga alta com o motivo', async () => {
    const fixture = await abrir('COMISSAO_TECNICA');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.nota-fadiga')?.textContent).toContain('regras sugeridas');

    for (const [nome, classe] of [
      ['Atleta 02', 'nivel-alta'],
      ['Atleta 03', 'nivel-media'],
      ['Atleta 04', 'nivel-baixa'],
      ['Atleta 05', 'nivel-nao-calculado'],
    ]) {
      linha(el, nome).click();
      fixture.detectChanges();
      vagaLivre(el).click();
      fixture.detectChanges();
      const jogador = [...el.querySelectorAll('app-campo-tatico app-jogador')].find((j) =>
        j.getAttribute('title')?.startsWith(nome),
      );
      expect(jogador?.querySelector('.disco')?.classList).toContain(classe);
    }
    const alta = [...el.querySelectorAll('app-campo-tatico app-jogador')].find((j) =>
      j.getAttribute('title')?.startsWith('Atleta 02'),
    );
    expect(alta?.getAttribute('title')).toContain('Fadiga alta: 3 jogos em 7 dias (limite: 3)');
    // Só a fadiga alta vira aviso, com o motivo.
    const avisos = [...el.querySelectorAll('.lista-atencao li')].map((l) => l.textContent?.trim());
    expect(avisos).toEqual(['Atleta 02 está com fadiga alta: 3 jogos em 7 dias (limite: 3).']);
  });

  it('avisa na hora ao escalar pendurado e suspenso', async () => {
    const fixture = await abrir('COMISSAO_TECNICA');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-campo-tatico .vaga')).toHaveLength(11);

    linha(el, 'Atleta 00').click();
    fixture.detectChanges();
    vagaLivre(el).click();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Atleta 00 está pendurado');
    expect(el.querySelector('.amarelos')?.textContent?.trim()).toBe('2');

    linha(el, 'Atleta 01').click();
    fixture.detectChanges();
    vagaLivre(el).click();
    fixture.detectChanges();
    const alerta = el.querySelector('[role=alert]');
    expect(alerta?.textContent).toContain('Atleta 01 está suspenso');
    expect(alerta?.classList).toContain('critico');
    expect(el.querySelectorAll('.lista-atencao li')).toHaveLength(2);
  });

  it('só salva com 11 titulares e envia a ordem das vagas', async () => {
    const fixture = await abrir('GESTOR');
    const el = fixture.nativeElement as HTMLElement;
    const salvar = () =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === 'Salvar',
      )!;
    for (let i = 2; i <= 12; i++) {
      expect(salvar().disabled).toBe(true);
      linha(el, `Atleta ${String(i).padStart(2, '0')}`).click();
      fixture.detectChanges();
      vagaLivre(el).click();
      fixture.detectChanges();
    }
    linha(el, 'Atleta 00').click();
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('.selecao button')]
      .find((b) => b.textContent?.includes('Para o banco'))!
      .click();
    fixture.detectChanges();
    expect(salvar().disabled).toBe(false);
    salvar().click();
    const req = http.expectOne('/api/v1/partidas/p1/escalacao?versao=A');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      formacao: '4-3-3',
      titulares: Array.from({ length: 11 }, (_, i) => `a${i + 2}`),
      reservas: ['a0'],
      posicoes: [],
      setas: [],
    });
    req.flush(escalacao('p1', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
  });

  it('perfil sem edição só vê', async () => {
    const fixture = await abrir('PREPARACAO_FISICA');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Só a comissão técnica e o gestor alteram');
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Salvar')).toBe(
      false,
    );
    linha(el, 'Atleta 00').click();
    fixture.detectChanges();
    expect(el.querySelector('.selecao')).toBeNull();
    expect(vagaLivre(el).disabled).toBe(true);
  });

  it('compara com a escalação anterior e usa como base', async () => {
    const fixture = await abrir('GESTOR', escalacao('p0', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    const el = fixture.nativeElement as HTMLElement;
    [...el.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.includes('Comparar'))!
      .click();
    fixture.detectChanges();
    expect(el.querySelector('.comparacao')?.textContent).toContain('Escalação anterior');
    expect(el.querySelectorAll('.chip.saiu')).toHaveLength(11);
    [...el.querySelectorAll<HTMLButtonElement>('.comparacao button')]
      .find((b) => b.textContent?.includes('Usar como base'))!
      .click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.chip.saiu')).toHaveLength(0);
    expect(el.querySelector('.contagem')?.textContent).toContain('11/11');
  });

  it('alterna para o adversário e volta sem recarregar nem perder a edição', async () => {
    const fixture = await abrir('GESTOR');
    const el = fixture.nativeElement as HTMLElement;
    const lado = (texto: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('.lado button')]
        .find((b) => b.textContent?.includes(texto))!
        .click();
    linha(el, 'Atleta 02').click();
    fixture.detectChanges();
    vagaLivre(el).click();
    fixture.detectChanges();
    expect(el.querySelector('.contagem')?.textContent).toContain('1/11');

    lado('Adversário');
    fixture.detectChanges();
    http.expectOne('/api/v1/partidas/p1/escalacao-provavel').flush(escalacaoProvavel());
    fixture.detectChanges();
    expect(el.querySelector('#titulo-campo-adversario')?.textContent).toContain('Rival FC');
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.includes('Salvar'))).toBe(
      false,
    );

    // Voltar não pede nada ao servidor (afterEach confere) e a edição continua lá.
    lado('Meu time');
    fixture.detectChanges();
    expect(el.querySelector('.contagem')?.textContent).toContain('1/11');
  });

  const ONZE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  function botao(el: HTMLElement, texto: string): HTMLButtonElement {
    const b = [...el.querySelectorAll<HTMLButtonElement>('button')].find((x) =>
      x.textContent?.trim().startsWith(texto),
    );
    expect(b, `botão "${texto}"`).toBeDefined();
    return b!;
  }

  function atletaNoCampo(el: HTMLElement, nome: string): HTMLButtonElement {
    return el.querySelector<HTMLButtonElement>(
      `.campo-corpo app-campo-tatico button[aria-label$="${nome}"]`,
    )!;
  }

  function ponteiro(alvo: Element, tipo: string, x: number, y: number) {
    const e = new MouseEvent(tipo, { bubbles: true, button: 0, clientX: x, clientY: y });
    Object.defineProperty(e, 'pointerId', { value: 1 });
    alvo.dispatchEvent(e);
  }

  /** Arrasta com o campo medindo 680 × 1000: 6,8 px por ponto de x e 10 px por ponto de y. */
  function arrastar(el: HTMLElement, alvo: Element, de: [number, number], para: [number, number]) {
    vi.spyOn(
      el.querySelector('.campo-corpo app-campo-tatico .campo')!,
      'getBoundingClientRect',
    ).mockReturnValue({ left: 0, top: 0, width: 680, height: 1000 } as DOMRect);
    ponteiro(alvo, 'pointerdown', ...de);
    ponteiro(alvo, 'pointermove', ...para);
    ponteiro(alvo, 'pointerup', ...para);
    alvo.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  }

  it('posiciona livre, desenha setas e salva tudo na versão aberta', async () => {
    const fixture = await abrir('GESTOR', null, [escalacao('p1', ONZE)]);
    const el = fixture.nativeElement as HTMLElement;
    const clicar = (texto: string) => {
      botao(el, texto).click();
      fixture.detectChanges();
    };
    clicar('Setas');
    arrastar(el, atletaNoCampo(el, 'Atleta 04'), [340, 820], [340, 500]);
    fixture.detectChanges();
    expect(el.querySelectorAll('.lista-de-setas li')).toHaveLength(1);

    // Mover o atleta leva a seta junto.
    clicar('Posicionar');
    arrastar(el, atletaNoCampo(el, 'Atleta 04'), [340, 820], [272, 720]);
    fixture.detectChanges();

    // Toque cria a seta padrão; a terceira passa do limite configurado.
    clicar('Setas');
    clicar('Marcação');
    // Toque que o navegador não transforma em clique, e depois o Enter do teclado.
    ponteiro(atletaNoCampo(el, 'Atleta 03'), 'pointerdown', 340, 910);
    ponteiro(atletaNoCampo(el, 'Atleta 03'), 'pointerup', 340, 910);
    atletaNoCampo(el, 'Atleta 03').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.lista-de-setas li')).toHaveLength(2);

    clicar('Salvar');
    const req = http.expectOne('/api/v1/partidas/p1/escalacao?versao=A');
    expect(req.request.body.posicoes).toEqual([{ vaga: 2, x: 40, y: 28 }]);
    expect(req.request.body.setas).toEqual([
      { atletaId: 'a4', funcao: 'DESLOCAMENTO', x: 40, y: 60 },
      { atletaId: 'a3', funcao: 'MARCACAO', x: 50, y: 27 },
    ]);
    req.flush(escalacao('p1', ONZE));
  });

  it('versão B começa pela A, compara as duas e trocar de versão não perde a edição', async () => {
    const fixture = await abrir('GESTOR', null, [escalacao('p1', ONZE)]);
    const el = fixture.nativeElement as HTMLElement;
    const clicar = (texto: string) => {
      botao(el, texto).click();
      fixture.detectChanges();
    };
    clicar('Versão B');
    expect(el.querySelector('.contagem')?.textContent).toContain('0/11');
    clicar('Copiar da versão A');
    expect(el.querySelector('.contagem')?.textContent).toContain('11/11');
    // Na B entra o Atleta 00 no lugar do 02.
    linha(el, 'Atleta 00').click();
    fixture.detectChanges();
    atletaNoCampo(el, 'Atleta 02').click();
    fixture.detectChanges();

    clicar('Comparar');
    const comparacao = el.querySelector<HTMLElement>('.comparacao')!;
    expect(comparacao.querySelectorAll('app-campo-tatico')).toHaveLength(2);
    expect(comparacao.querySelector('.chip.saiu')?.textContent).toContain('Atleta 02');
    expect(comparacao.querySelector('.chip.entrou')?.textContent).toContain('Atleta 00');

    clicar('Versão A');
    expect(atletaNoCampo(el, 'Atleta 02')).not.toBeNull();
    // A comparação é sempre da A para a B.
    expect(el.querySelector('.comparacao .chip.saiu')?.textContent).toContain('Atleta 02');
    clicar('Versão B');
    expect(atletaNoCampo(el, 'Atleta 00')).not.toBeNull();
    expect(botao(el, 'Salvar').disabled).toBe(false);
  });

  it('troca a versão do jogo só depois de salva', async () => {
    const b: EscalacaoResposta = { ...escalacao('p1', ONZE), versao: 'B', principal: false };
    const fixture = await abrir('GESTOR', null, [escalacao('p1', ONZE), b]);
    const el = fixture.nativeElement as HTMLElement;
    expect(botao(el, 'Versão A').textContent).toContain('do jogo');
    botao(el, 'Versão B').click();
    fixture.detectChanges();
    botao(el, 'Usar a versão B no jogo').click();
    const req = http.expectOne('/api/v1/partidas/p1/escalacao/versao-do-jogo?versao=B');
    expect(req.request.method).toBe('PUT');
    req.flush(null);
    fixture.detectChanges();
    expect(botao(el, 'Versão B').textContent).toContain('do jogo');
    expect(botao(el, 'Versão A').textContent).not.toContain('do jogo');
  });

  it('"e se" mostra o efeito nos avisos, descarta sem gravar e só grava ao confirmar', async () => {
    const fixture = await abrir('COMISSAO_TECNICA', null, [escalacao('p1', ONZE)]);
    const el = fixture.nativeElement as HTMLElement;
    const clicar = (texto: string) => {
      botao(el, texto).click();
      fixture.detectChanges();
    };
    const trocar = (entra: string, sai: string) => {
      linha(el, entra).click();
      fixture.detectChanges();
      atletaNoCampo(el, sai).click();
      fixture.detectChanges();
    };
    clicar('E se…');
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Salvar')).toBe(
      false,
    );
    trocar('Atleta 01', 'Atleta 02');
    const painel = () => el.querySelector('.simulacao')!;
    expect(painel().querySelector('.lista-atencao')?.textContent).toContain(
      'Atleta 01 está suspenso',
    );
    expect(painel().querySelector('.piorou')?.textContent).toContain('Indisponíveis');
    // O Atleta 02, com fadiga alta, saiu.
    expect(painel().querySelector('.chip')?.textContent).toContain('Atleta 02');

    clicar('Descartar');
    expect(el.querySelector('.simulacao')).toBeNull();
    expect(atletaNoCampo(el, 'Atleta 02')).not.toBeNull();
    expect(botao(el, 'Salvar').disabled).toBe(true);
    http.expectNone((r) => r.method === 'PUT');

    clicar('E se…');
    trocar('Atleta 00', 'Atleta 02');
    clicar('Confirmar e salvar');
    const req = http.expectOne('/api/v1/partidas/p1/escalacao?versao=A');
    expect(req.request.body.titulares[0]).toBe('a0');
    req.flush(escalacao('p1', [0, ...ONZE.slice(1)]));
    fixture.detectChanges();
    expect(el.querySelector('.simulacao')).toBeNull();
  });

  it('quem só lê vê as setas e pode esconder, sem ferramentas de edição', async () => {
    const salva = {
      ...escalacao('p1', ONZE),
      setas: [{ atletaId: 'a4', funcao: 'APOIO' as const, x: 50, y: 60 }],
    };
    const fixture = await abrir('PREPARACAO_FISICA', null, [salva]);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.setas .linha')).toHaveLength(1);
    expect(el.querySelector('.ferramentas mat-button-toggle-group')).toBeNull();
    expect(el.querySelector('.versoes')).toBeNull();
    botao(el, 'Esconder setas').click();
    fixture.detectChanges();
    expect(el.querySelector('.setas')).toBeNull();
  });
});

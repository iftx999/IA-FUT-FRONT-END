import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Perfil } from '../../core/auth/perfis';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import ElencoPelaFonte from './elenco-pela-fonte';
import { AtletaDaFonte, ElencoDaFonte, porSetor } from './rotulos';

function atleta(parcial: Partial<AtletaDaFonte> & { id: string }): AtletaDaFonte {
  return {
    nome: `Atleta ${parcial.id}`,
    numero: null,
    posicaoGeral: 'DEFENSOR',
    posicaoSugerida: null,
    dataNascimento: null,
    noElenco: null,
    homonimo: null,
    ...parcial,
  };
}

const JOAO = atleta({
  id: '10186',
  nome: 'João Ricardo',
  numero: 1,
  posicaoGeral: 'GOLEIRO',
  posicaoSugerida: 'GOLEIRO',
  dataNascimento: '1988-09-06',
});
const TINGA = atleta({ id: '10413', nome: 'Tinga', numero: 2, dataNascimento: '1993-09-01' });
const NOVATO = atleta({ id: '500', nome: 'Novato', numero: 30, posicaoGeral: 'ATACANTE' });
const LIGADO = atleta({
  id: '600',
  nome: 'Lucas Sasha',
  numero: 88,
  posicaoGeral: 'MEIO_CAMPISTA',
  dataNascimento: '1990-03-01',
  noElenco: { id: 'a-600', nome: 'Lucas Sasha', posicao: 'VOLANTE', ativo: true },
});

const ELENCO: ElencoDaFonte = {
  equipeId: '154',
  equipe: 'Fortaleza EC',
  temporada: 2024,
  atletas: [JOAO, TINGA, LIGADO, NOVATO],
  aviso: 'A API-Football liberou só parte das datas de nascimento de 2024.',
};

describe('ElencoPelaFonte', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ElencoPelaFonte],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: Perfil = 'GESTOR', elenco: ElencoDaFonte = ELENCO) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(ElencoPelaFonte);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/api/v1/clube-pela-fonte'))
      .flush({
        equipeId: '154',
        equipe: 'Fortaleza EC',
        competicoes: [{ competicaoId: 'c1', nome: 'Serie A', temporada: 2024, fonteId: 'f1' }],
      });
    const req = http.expectOne((r) => r.url.endsWith('/clube-pela-fonte/elenco'));
    expect(req.request.params.get('temporada')).toBe('2024');
    req.flush(elenco);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function linha(el: HTMLElement, nome: string): HTMLElement {
    const li = [...el.querySelectorAll<HTMLElement>('.atletas > li')].find((x) =>
      x.querySelector('strong')?.textContent?.includes(nome),
    );
    if (!li) throw new Error(`linha ${nome} não encontrada`);
    return li;
  }

  function botao(raiz: HTMLElement, texto: string): HTMLButtonElement {
    const b = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((x) =>
      x.textContent?.includes(texto),
    );
    if (!b) throw new Error(`botão ${texto} não encontrado`);
    return b;
  }

  it('lista por setor com número, data quando há e o que já está no elenco', async () => {
    const { el } = await abrir();

    expect(el.textContent).toContain('Fortaleza EC na API-Football · 1 de 4 no elenco');
    expect([...el.querySelectorAll('.setor')].map((h) => h.textContent?.trim())).toEqual([
      'Goleiros 1',
      'Defensores 1',
      'Meio-campistas 1',
      'Atacantes 1',
    ]);
    expect(linha(el, 'João Ricardo').querySelector('.camisa')?.textContent?.trim()).toBe('1');
    expect(linha(el, 'João Ricardo').textContent).toContain('06/09/1988');
    expect(linha(el, 'Novato').textContent).toContain('Sem data na fonte');
    expect(linha(el, 'Lucas Sasha').classList).toContain('no-elenco');
    expect(linha(el, 'Lucas Sasha').textContent).toContain('Volante');
    expect(el.querySelector('.aviso')?.textContent).toContain('só parte');
  });

  it('adicionar confirma a posição e a data: só goleiro vem sugerido', async () => {
    const { fixture, el } = await abrir();

    botao(linha(el, 'João Ricardo'), 'Adicionar').click();
    fixture.detectChanges();
    expect(formularioDe(fixture).getRawValue()).toEqual({
      posicao: 'GOLEIRO',
      dataNascimento: '1988-09-06',
    });
    botao(el, 'Cancelar').click();
    fixture.detectChanges();

    botao(linha(el, 'Tinga'), 'Adicionar').click();
    fixture.detectChanges();
    const form = formularioDe(fixture);
    expect(form.getRawValue()).toEqual({ posicao: null, dataNascimento: '1993-09-01' });
    botao(el, 'Confirmar').click();
    fixture.detectChanges();
    http.expectNone((r) => r.url.includes('/adicionar'));
    expect(el.textContent).toContain('Escolha a posição');

    form.patchValue({ posicao: 'LATERAL_DIREITO' });
    botao(el, 'Confirmar').click();
    const post = http.expectOne((r) => r.url.endsWith('/clube-pela-fonte/elenco/10413/adicionar'));
    expect(post.request.body).toEqual({
      temporada: 2024,
      posicao: 'LATERAL_DIREITO',
      dataNascimento: '1993-09-01',
    });
    post.flush({
      ...TINGA,
      noElenco: { id: 'a-1', nome: 'Tinga', posicao: 'LATERAL_DIREITO', ativo: true },
    });
    fixture.detectChanges();
    expect(linha(el, 'Tinga').classList).toContain('no-elenco');
    expect(linha(el, 'Tinga').textContent).toContain('Lateral direito');
    expect(el.textContent).toContain('2 de 4 no elenco');
  });

  it('sem data na fonte o gestor informa, e o erro do servidor aparece na linha', async () => {
    const { fixture, el } = await abrir();
    botao(linha(el, 'Novato'), 'Adicionar').click();
    fixture.detectChanges();
    const form = formularioDe(fixture);
    expect(form.controls['dataNascimento'].value).toBeNull();
    form.patchValue({ posicao: 'CENTROAVANTE', dataNascimento: '2004-02-10' });
    botao(el, 'Confirmar').click();
    http
      .expectOne((r) => r.url.endsWith('/elenco/500/adicionar'))
      .flush({ detail: 'Novato já está no elenco.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(linha(el, 'Novato').querySelector('[role="alert"]')?.textContent).toContain(
      'já está no elenco',
    );
  });

  it('homônimo do elenco é ligado sem duplicar', async () => {
    const comHomonimo = {
      ...ELENCO,
      atletas: [
        { ...JOAO, homonimo: { id: 'a-9', nome: 'Joao Ricardo', posicao: 'GOLEIRO', ativo: true } },
      ],
    } satisfies ElencoDaFonte;
    const { fixture, el } = await abrir('GESTOR', comHomonimo);

    expect(linha(el, 'João Ricardo').textContent).toContain('já há um Joao Ricardo no elenco');
    botao(el, 'É o Joao Ricardo').click();
    const post = http.expectOne((r) => r.url.endsWith('/elenco/10186/ligar'));
    expect(post.request.body).toEqual({ temporada: 2024, atletaId: 'a-9' });
    post.flush({
      ...JOAO,
      noElenco: { id: 'a-9', nome: 'Joao Ricardo', posicao: 'GOLEIRO', ativo: true },
    });
    fixture.detectChanges();
    expect(linha(el, 'João Ricardo').textContent).toContain('no elenco como Joao Ricardo');
  });

  it('analista vê o elenco sem botões de adicionar', async () => {
    const { el } = await abrir('ANALISTA');
    expect(el.querySelectorAll('.estado button').length).toBe(0);
    expect(linha(el, 'Tinga').textContent).toContain('Fora do elenco');
  });

  it('sem vínculo com a fonte, leva para "Montar pela fonte"', async () => {
    entrarComo('GESTOR');
    const fixture = TestBed.createComponent(ElencoPelaFonte);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/api/v1/clube-pela-fonte'))
      .flush({ equipeId: null, equipe: null, competicoes: [] });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('ainda não está vinculado');
    expect(el.querySelector('a[href="/clube/fonte"]')).not.toBeNull();
    http.expectNone((r) => r.url.endsWith('/elenco'));
  });

  it('filtra por situação e agrupa sem setores vazios', () => {
    expect(porSetor(ELENCO.atletas, 'NO_ELENCO').map((g) => g.rotulo)).toEqual(['Meio-campistas']);
    expect(porSetor(ELENCO.atletas, 'FORA').flatMap((g) => g.atletas.map((a) => a.id))).toEqual([
      '10186',
      '10413',
      '500',
    ]);
    expect(porSetor([atleta({ id: '1', posicaoGeral: null })], 'TODOS')[0].rotulo).toBe(
      'Sem posição na fonte',
    );
  });
});

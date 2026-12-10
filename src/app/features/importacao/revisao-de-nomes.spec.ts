import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ImportacaoDeColetaResposta, NomeEmRevisaoResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import RevisaoDeNomes from './revisao-de-nomes';
import { resumo } from './rotulos';

function nome(extra: Partial<NomeEmRevisaoResposta> = {}): NomeEmRevisaoResposta {
  return {
    id: 'e1',
    tipo: 'TIME',
    fonteId: 'f1',
    fonte: 'API de teste',
    idExterno: 't-40',
    nomeNaFonte: 'Atlético-GO',
    sugestoes: [
      { id: 'x1', nome: 'Atlético Goianiense' },
      { id: 'x2', nome: 'Atlético Mineiro' },
    ],
    criadaEm: new Date().toISOString(),
    ...extra,
  };
}

function importacao(extra: Partial<ImportacaoDeColetaResposta> = {}): ImportacaoDeColetaResposta {
  return {
    coletaId: 'c1',
    fonteId: 'f1',
    fonte: 'API de teste',
    situacao: 'COM_PENDENCIAS',
    partidasImportadas: 2,
    partidasPendentes: 1,
    cartoesImportados: 1,
    cartoesPendentes: 1,
    cartoesRecusados: 0,
    erro: null,
    processadaEm: new Date().toISOString(),
    ...extra,
  };
}

const pagina = <T>(itens: T[]) => ({
  itens,
  pagina: 0,
  tamanho: 50,
  totalItens: itens.length,
  totalPaginas: 1,
});

describe('RevisaoDeNomes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RevisaoDeNomes], providers: providersDeTeste() });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(
    itens = [
      nome(),
      nome({ id: 'e2', tipo: 'ATLETA', nomeNaFonte: 'Gabriel Souza', sugestoes: [] }),
    ],
  ) {
    entrarComo('ANALISTA');
    const fixture = TestBed.createComponent(RevisaoDeNomes);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/importacao/revisao').flush(pagina(itens));
    http.expectOne((r) => r.url === '/api/v1/importacao/coletas').flush(pagina([importacao()]));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra cada nome com as sugestões e o resultado das importações', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;
    const fila = el.querySelectorAll('.fila > li');
    expect(fila).toHaveLength(2);
    expect(fila[0].textContent).toContain('Atlético-GO');
    expect(fila[0].querySelectorAll('.sugestao')).toHaveLength(2);
    expect(fila[1].textContent).toContain('Nenhum nome parecido');
    expect(el.querySelector('.contador')?.textContent?.trim()).toBe('2');
    expect(el.querySelector('.importacoes')?.textContent).toContain('Com pendências');
  });

  it('liga o nome à sugestão escolhida e tira da fila', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.sugestao') as HTMLButtonElement).click();
    const req = http.expectOne('/api/v1/importacao/revisao/e1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ entidadeId: 'x1' });
    req.flush({ id: 'e1', situacao: 'LIGADA', entidadeId: 'x1', pendentesRestantes: 1 });
    http
      .expectOne((r) => r.url === '/api/v1/importacao/coletas')
      .flush(pagina([importacao({ situacao: 'COMPLETA' })]));
    fixture.detectChanges();
    expect(el.querySelectorAll('.fila > li')).toHaveLength(1);
    expect(el.querySelector('.contador')?.textContent?.trim()).toBe('1');
    expect(el.querySelector('.importacoes')?.textContent).toContain('Completa');
  });

  it('procura outro item do mesmo tipo e permite ignorar', async () => {
    const fixture = await abrir([nome({ tipo: 'ATLETA', nomeNaFonte: 'G. Gómez', sugestoes: [] })]);
    const el = fixture.nativeElement as HTMLElement;
    const [procurar, ignorar] = Array.from(el.querySelectorAll<HTMLButtonElement>('.acoes button'));
    procurar.click();
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 300));
    const busca = http.expectOne((r) => r.url === '/api/v1/importacao/opcoes');
    expect(busca.request.params.get('tipo')).toBe('ATLETA');
    busca.flush([{ id: 'a9', nome: 'Gustavo Gómez' }]);
    fixture.detectChanges();
    expect(el.querySelector('.busca')?.textContent).toContain('Gustavo Gómez');

    ignorar.click();
    const req = http.expectOne('/api/v1/importacao/revisao/e1/ignorar');
    expect(req.request.method).toBe('POST');
    req.flush({ id: 'e1', situacao: 'IGNORADA', entidadeId: null, pendentesRestantes: 0 });
    http.expectOne((r) => r.url === '/api/v1/importacao/coletas').flush(pagina([]));
    fixture.detectChanges();
    expect(el.querySelector('.fila')?.textContent).toContain('Nada para revisar');
  });

  it('resume o que cada importação fez', () => {
    expect(resumo(importacao())).toBe('2 partidas e 1 cartão importados; 2 itens aguardam revisão');
    expect(resumo(importacao({ situacao: 'INVALIDA', erro: 'competição ausente' }))).toBe(
      'competição ausente',
    );
    expect(
      resumo(importacao({ partidasPendentes: 0, cartoesPendentes: 0, cartoesRecusados: 1 })),
    ).toBe('2 partidas e 1 cartão importados; 1 cartão recusado');
  });
});

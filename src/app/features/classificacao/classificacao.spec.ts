import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import Classificacao from './classificacao';
import { COMPETICOES, tabela } from './dados-de-teste';

describe('Classificacao', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Classificacao],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(perfil: 'GESTOR' | 'ANALISTA' = 'GESTOR') {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(Classificacao);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/v1/competicoes')
      .flush({ itens: COMPETICOES, pagina: 0, tamanho: 100, totalItens: 2, totalPaginas: 1 });
    http.expectOne((r) => r.url === '/api/v1/competicoes/c1/classificacao').flush(tabela());
    http
      .expectOne((r) => r.url === '/api/v1/disciplina')
      .flush({
        itens: [
          {
            atleta: { id: 'a1', nome: 'Diego Sales', posicao: 'MEIA' },
            competicaoId: 'c1',
            competicaoNome: 'Brasileirão Série A',
            estado: 'PENDURADO',
            amarelos: 2,
            amarelosAcumulados: 2,
            amarelosParaSuspensao: 3,
            jogosDeSuspensao: 0,
            vermelhos: 0,
          },
        ],
        pagina: 0,
        tamanho: 100,
        totalItens: 1,
        totalPaginas: 1,
      });
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/v1/competicoes/c1/cenario')
      .flush({
        competicaoId: 'c1',
        calendarioCompleto: false,
        times: 4,
        jogosCadastrados: 0,
        motivo: 'CLUBE_SEM_JOGOS',
        calculo: null,
      });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra a tabela com destaque do clube e do próximo adversário, zonas e pendurados', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;
    const linhas = el.querySelectorAll('tbody tr');
    expect(linhas).toHaveLength(4);
    expect(linhas[0].classList).toContain('nosso');
    expect(linhas[0].textContent).toContain('Seu clube');
    expect(linhas[0].querySelector('.pendurados')?.textContent?.trim()).toBe('1');
    expect(linhas[2].classList).toContain('proximo');
    expect(linhas[2].textContent).toContain('Próximo adversário');
    expect(linhas[1].querySelector('.pendurados')).toBeNull();
    expect((linhas[3].querySelector('.faixa-zona') as HTMLElement).style.background).toContain(
      '--status-critico',
    );
    expect(el.querySelector('.legenda')?.textContent).toContain('Rebaixamento (4º)');
    expect(el.querySelector('.legenda')?.textContent).toContain('Vitórias › Saldo de gols');
    expect(linhas[2].querySelector('a')?.getAttribute('href')).toContain(
      '/calendario/times/t3?competicao=c1',
    );
  });

  it('filtra por mando e rodada', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    const visitante = Array.from(el.querySelectorAll('mat-button-toggle button')).find((b) =>
      b.textContent?.includes('Visitante'),
    ) as HTMLButtonElement;
    visitante.click();
    const req = http.expectOne((r) => r.url === '/api/v1/competicoes/c1/classificacao');
    expect(req.request.params.get('mando')).toBe('VISITANTE');
    req.flush(tabela({ mando: 'VISITANTE' }));
    fixture.detectChanges();
    expect(el.querySelector('.legenda')?.textContent).toContain('Só jogos como visitante');
    // O cenário é sempre do campeonato inteiro: some com filtro.
    expect(el.querySelector('app-cenario-da-tabela')).toBeNull();
  });

  it('analista não vê o botão de regras', async () => {
    const el = (await abrir('ANALISTA')).nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Regras da tabela');
  });
});

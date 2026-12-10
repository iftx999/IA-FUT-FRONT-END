import { HttpRequest } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import Calendario from './calendario';
import { CLUBE, LIGA, pagina, partida } from './dados-de-teste';

describe('Calendario', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Calendario],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const partidas = (filtro: (r: HttpRequest<unknown>) => boolean) =>
    http.match((r) => r.url === '/api/v1/partidas' && filtro(r));

  async function abrir(perfil: Perfil) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(Calendario);
    fixture.detectChanges();
    http.expectOne('/api/v1/clube').flush(CLUBE);
    http.expectOne((r) => r.url === '/api/v1/competicoes').flush(pagina([LIGA]));
    const [destaque] = partidas((r) => r.params.get('tamanho') === '10');
    destaque.flush(
      pagina([
        partida({ id: 'adiada', situacao: 'ADIADA' }),
        partida({ id: 'proxima', visitante: { id: 'gre', nome: 'Grêmio', sigla: 'GRE' } }),
      ]),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('destaca o próximo jogo que não está adiado e lista os próximos', async () => {
    const fixture = await abrir('MEDICO');
    const [lista] = partidas((r) => r.params.get('periodo') === 'PROXIMAS');
    expect(lista.request.params.get('tamanho')).toBe('20');
    lista.flush(pagina([partida()]));
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.destaque')?.textContent).toContain('Grêmio');
    expect(el.querySelector('.jogos')?.textContent).toContain('Flamengo');
    expect(el.textContent).not.toContain('Nova partida');
  });

  it('resultados mostram o desfecho do ponto de vista do clube e filtram por competição', async () => {
    const fixture = await abrir('COMISSAO_TECNICA');
    partidas(() => true).forEach((r) => r.flush(pagina([])));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Nova partida');

    el.querySelectorAll<HTMLButtonElement>('mat-button-toggle button')[1].click();
    const [resultados] = partidas((r) => r.params.get('periodo') === 'PASSADAS');
    resultados.flush(
      pagina([partida({ situacao: 'ENCERRADA', golsMandante: 0, golsVisitante: 2 })]),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.selo')?.textContent).toContain('Derrota');
    expect(el.querySelector('.placar')?.textContent).toContain('0 × 2');
  });
});

import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CargaDoAtletaResposta } from '../../api/models';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import CargaDoAtleta from './carga-do-atleta';
import { resumo } from './dados-de-teste';
import { periodo } from './periodo';

describe('CargaDoAtleta', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CargaDoAtleta],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    entrarComo('PREPARACAO_FISICA');
  });

  afterEach(() => http.verify());

  function detalhe(): CargaDoAtletaResposta {
    const { de, ate } = periodo(28);
    return {
      de,
      ate,
      resumo: resumo(),
      sessoes: [
        {
          id: 's1',
          atletaId: 'a1',
          data: ate,
          sessao: 1,
          minutos: 75,
          carga: 450,
          pse: 6,
          origem: 'MANUAL',
        },
        {
          id: 's2',
          atletaId: 'a1',
          data: ate,
          sessao: 2,
          minutos: 40,
          carga: 200,
          pse: null,
          origem: 'CSV',
        },
      ],
      jogos: [
        {
          partidaId: 'p1',
          data: de,
          adversario: 'Flamengo',
          minutos: 90,
          titular: true,
          expulso: false,
        },
      ],
    };
  }

  async function abrir() {
    const fixture = TestBed.createComponent(CargaDoAtleta);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/atletas/a1/carga').flush(detalhe());
    http.expectOne('/api/v1/fadiga').flush({
      referencia: '2026-12-08',
      regrasSugeridas: false,
      atletas: [
        {
          atletaId: 'a1',
          nivel: 'MEDIA',
          motivos: ['180 min jogados em 7 dias (limite: 180)'],
          pendencias: ['1 partida sem escalação salva nos últimos 7 dias'],
        },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('mostra sessões, jogos e o gráfico com o dia somado', async () => {
    const { el } = await abrir();
    expect(el.querySelector('h1')?.textContent).toContain('João Pedro');
    const fadiga = el.querySelector('.fadiga');
    expect(fadiga?.classList).toContain('nivel-media');
    expect(fadiga?.textContent).toContain('Fadiga hoje: média');
    expect(fadiga?.textContent).toContain('180 min jogados em 7 dias');
    expect(fadiga?.textContent).toContain('Pode estar subestimada');
    expect(el.querySelectorAll('.tabela tbody tr')).toHaveLength(2);
    expect(el.textContent).toContain('Planilha');
    expect(el.textContent).toContain('2ª sessão');
    expect(el.querySelector('.jogos')?.textContent).toContain('Flamengo');
    // 28 dias no gráfico; uma barra (dia com duas sessões) e um dia de jogo.
    expect(el.querySelectorAll('rect.alvo')).toHaveLength(28);
    expect(el.querySelectorAll('path.barra')).toHaveLength(1);
    expect(el.querySelectorAll('g.jogo')).toHaveLength(1);
    expect(el.querySelector('rect.alvo:last-of-type')?.getAttribute('aria-label')).toContain(
      'carga 650, 2 sessões',
    );
  });

  it('apaga uma sessão e recarrega', async () => {
    const { el } = await abrir();
    el.querySelector<HTMLButtonElement>('.acao button')?.click();
    const req = http.expectOne('/api/v1/cargas/s1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    http.expectOne((r) => r.url === '/api/v1/atletas/a1/carga').flush(detalhe());
  });
});

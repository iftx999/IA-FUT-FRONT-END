import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MinutosDaPartidaResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { pagina, partida } from '../calendario/dados-de-teste';
import { minutos } from './dados-de-teste';
import { MinutosDaPartida } from './minutos-da-partida';

const ATLETAS = [
  { id: 'a1', nome: 'João Pedro', posicao: 'VOLANTE' },
  { id: 'a2', nome: 'Caio Lima', posicao: 'ZAGUEIRO' },
  { id: 'a3', nome: 'Rafael Souza', posicao: 'CENTROAVANTE' },
  { id: 'a4', nome: 'Davi Alves', posicao: 'MEIO_CAMPO' },
].map((a) => ({ ...a, dataNascimento: '2000-01-01', status: 'APTO', ativo: true }));

describe('MinutosDaPartida', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MinutosDaPartida],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    entrarComo('PREPARACAO_FISICA');
  });

  afterEach(() => http.verify());

  async function abrir(resposta: MinutosDaPartidaResposta, podeEditar = true) {
    const fixture = TestBed.createComponent(MinutosDaPartida);
    fixture.componentRef.setInput('partida', partida({ situacao: 'ENCERRADA' }));
    fixture.componentRef.setInput('podeEditar', podeEditar);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/atletas').flush(pagina(ATLETAS));
    http.expectOne('/api/v1/partidas/p1/minutos').flush(resposta);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('mostra o tempo em campo de cada atleta', async () => {
    const { el } = await abrir(minutos());
    const linhas = Array.from(el.querySelectorAll('.linhas li')).map((l) =>
      l.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(linhas[0]).toContain('João Pedro');
    expect(linhas[0]).toContain("→60'60'");
    expect(linhas[2]).toContain("60'→30'");
    expect(el.textContent).toContain('90 min (padrão)');
  });

  it('sem escalação, manda salvar a escalação', async () => {
    const { el } = await abrir(minutos({ comEscalacao: false, participacoes: [], reservas: [] }));
    expect(el.textContent).toContain('Salve a escalação');
    expect(el.querySelector('.linhas')).toBeNull();
  });

  it('registra duração e substituições', async () => {
    const { fixture, el } = await abrir(minutos());
    Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('Registrar duração'))
      ?.click();
    fixture.detectChanges();
    Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('Adicionar substituição'))
      ?.click();
    fixture.detectChanges();
    formularioDe(fixture).patchValue({
      duracaoMin: 96,
      substituicoes: [{}, { minuto: 80, saiId: 'a2', entraId: 'a4' }],
    });
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/v1/partidas/p1/minutos');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      duracaoMin: 96,
      substituicoes: [
        { minuto: 60, saiId: 'a1', entraId: 'a3' },
        { minuto: 80, saiId: 'a2', entraId: 'a4' },
      ],
    });
    req.flush(minutos({ duracaoMin: 96, duracaoRegistrada: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('form')).toBeNull();
  });

  it('mostra a recusa do back', async () => {
    const { fixture, el } = await abrir(minutos());
    Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('Registrar duração'))
      ?.click();
    fixture.detectChanges();
    el.querySelector('form')?.dispatchEvent(new Event('submit'));
    http
      .expectOne((r) => r.method === 'PUT')
      .flush({ detail: 'um reserva só entra uma vez' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('só entra uma vez');
  });

  it('quem não edita não vê o registro; inconsistência é avisada', async () => {
    const { el } = await abrir(
      minutos({ inconsistencia: 'o atleta que sai não está em campo' }),
      false,
    );
    expect(el.textContent).not.toContain('Registrar duração');
    expect(el.querySelector('.aviso')?.textContent).toContain('não está em campo');
  });
});

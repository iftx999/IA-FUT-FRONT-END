import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import Notificacoes from './notificacoes';
import { notificacao, pagina } from './dados-de-teste';

describe('Notificacoes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Notificacoes],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir() {
    entrarComo('COMISSAO_TECNICA');
    const fixture = TestBed.createComponent(Notificacoes);
    fixture.detectChanges();
    http.expectOne('/api/v1/notificacoes/resumo').flush({ naoLidas: 1 });
    http
      .expectOne((r) => r.url === '/api/v1/notificacoes')
      .flush(
        pagina([
          notificacao(),
          notificacao({
            id: 'n2',
            tipo: 'LESAO',
            prioridade: 'CRITICO',
            titulo: 'Caio está indisponível',
            mensagem: 'Previsão de retorno: 20/12/2026.',
            lidaEm: new Date().toISOString(),
          }),
        ]),
      );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('lista os alertas com prioridade e marca os não lidos', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;
    const itens = el.querySelectorAll('li');
    expect(itens).toHaveLength(2);
    expect(itens[0].classList).toContain('nao-lida');
    expect(itens[0].textContent).toContain('Atenção');
    expect(itens[1].textContent).toContain('Crítico');
    expect(itens[1].classList).not.toContain('nao-lida');
    expect(el.textContent).toContain('Hoje');
  });

  it('confirma a leitura e baixa o contador do sino', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('li .ler') as HTMLButtonElement).click();
    const req = http.expectOne('/api/v1/notificacoes/n1/leitura');
    expect(req.request.method).toBe('POST');
    req.flush(notificacao({ lidaEm: new Date().toISOString() }));
    fixture.detectChanges();
    expect(el.querySelector('li')?.classList).not.toContain('nao-lida');
    expect(el.textContent).toContain('Não lidas (0)');
  });
});

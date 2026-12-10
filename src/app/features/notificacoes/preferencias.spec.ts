import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entrarComo, providersDeTeste } from '../../../testing/autenticacao';
import { WhatsappResposta } from '../../api/models';
import Preferencias from './preferencias';

describe('Preferencias de notificação', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Preferencias],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const semWhatsapp: WhatsappResposta = {
    disponivel: true,
    telefone: null,
    desde: null,
    aguardandoCodigo: null,
    codigoExpiraEm: null,
    termo: 'Autorizo o envio.',
    termoVersao: 1,
  };
  const ligado = { ...semWhatsapp, telefone: '•••• 8888', desde: '2026-12-10T12:00:00Z' };

  async function abrir(emailDisponivel = true, whatsapp: WhatsappResposta = semWhatsapp) {
    entrarComo('GESTOR');
    const fixture = TestBed.createComponent(Preferencias);
    fixture.detectChanges();
    http.expectOne('/api/v1/notificacoes/preferencias').flush({
      tipos: [
        {
          tipo: 'PENDURADO',
          rotulo: 'Atleta pendurado',
          prioridade: 'ATENCAO',
          painel: true,
          email: true,
          whatsapp: false,
          temWhatsapp: true,
        },
        {
          tipo: 'SUSPENSAO',
          rotulo: 'Suspensão confirmada',
          prioridade: 'CRITICO',
          painel: true,
          email: true,
          whatsapp: false,
          temWhatsapp: true,
        },
      ],
      silencioInicio: null,
      silencioFim: null,
      emailDisponivel,
    });
    http.expectOne('/api/v1/notificacoes/whatsapp').flush(whatsapp);
    http.expectOne('/api/v1/alertas/whatsapp/uso').flush({
      disponivel: true,
      dia: '2026-12-10',
      mensagens: 12,
      limite: 200,
      bloqueadas: 0,
      falhas: 1,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra só os tipos do perfil e salva canais e horário silencioso', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tbody tr')).toHaveLength(2);

    (
      el.querySelector('input[aria-label="Atleta pendurado por e-mail"]') as HTMLInputElement
    ).click();
    (el.querySelector('mat-slide-toggle button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelector('.rodape button') as HTMLButtonElement).click();

    const req = http.expectOne('/api/v1/notificacoes/preferencias');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      tipos: [
        { tipo: 'PENDURADO', painel: true, email: false, whatsapp: false },
        { tipo: 'SUSPENSAO', painel: true, email: true, whatsapp: false },
      ],
      silencioInicio: '22:00',
      silencioFim: '07:00',
    });
  });

  it('desliga o e-mail quando o ambiente não tem servidor de e-mail', async () => {
    const el = (await abrir(false)).nativeElement as HTMLElement;
    expect(
      (el.querySelector('input[aria-label="Atleta pendurado por e-mail"]') as HTMLInputElement)
        .disabled,
    ).toBe(true);
    expect(el.textContent).toContain('não está configurado');
  });

  it('WhatsApp: só liga com aceite e código, e aí mostra a coluna dos alertas', async () => {
    const fixture = await abrir();
    const el = fixture.nativeElement as HTMLElement;
    const caixa = el.querySelector('app-whatsapp') as HTMLElement;
    const botao = (texto: string) =>
      [...caixa.querySelectorAll('button')].find((b) => b.textContent?.includes(texto))!;
    const escrever = (seletor: string, valor: string) => {
      const campo = caixa.querySelector<HTMLInputElement>(seletor)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    expect(el.querySelectorAll('thead th')).toHaveLength(4);
    expect(caixa.textContent).toContain('12 de 200 mensagens');

    escrever('input[type=tel]', '85 99999-8888');
    expect(botao('Receber código').disabled).toBe(true);
    caixa.querySelector<HTMLInputElement>('mat-checkbox input')!.click();
    fixture.detectChanges();
    botao('Receber código').click();
    const pedido = http.expectOne('/api/v1/notificacoes/whatsapp');
    expect(pedido.request.body).toEqual({
      telefone: '85 99999-8888',
      aceito: true,
      termoVersao: 1,
    });
    pedido.flush({ ...semWhatsapp, aguardandoCodigo: '•••• 8888' });
    await fixture.whenStable();
    fixture.detectChanges();

    escrever('input[name=codigo]', '123456');
    botao('Confirmar número').click();
    http
      .expectOne('/api/v1/notificacoes/whatsapp/confirmacao')
      .flush({ detail: 'Código incorreto.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(caixa.querySelector('[role=alert]')?.textContent).toContain('Código incorreto.');

    botao('Confirmar número').click();
    http.expectOne('/api/v1/notificacoes/whatsapp/confirmacao').flush(ligado);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(caixa.textContent).toContain('•••• 8888');
    expect(el.querySelectorAll('thead th')).toHaveLength(5);
  });

  it('WhatsApp: marca um alerta e sair esconde a coluna', async () => {
    const fixture = await abrir(true, ligado);
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLInputElement>(
      'input[aria-label="Suspensão confirmada por WhatsApp"]',
    )!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.rodape button')!.click();
    const salvar = http.expectOne('/api/v1/notificacoes/preferencias');
    expect(salvar.request.body.tipos[1]).toEqual({
      tipo: 'SUSPENSAO',
      painel: true,
      email: true,
      whatsapp: true,
    });

    [...el.querySelectorAll<HTMLButtonElement>('app-whatsapp button')]
      .find((b) => b.textContent?.includes('Sair do WhatsApp'))!
      .click();
    const sair = http.expectOne('/api/v1/notificacoes/whatsapp');
    expect(sair.request.method).toBe('DELETE');
    sair.flush(semWhatsapp);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelectorAll('thead th')).toHaveLength(4);
  });

  it('WhatsApp: sem configuração no ambiente, só informa', async () => {
    const el = (await abrir(true, { ...semWhatsapp, disponivel: false }))
      .nativeElement as HTMLElement;
    expect(el.querySelector('app-whatsapp')?.textContent).toContain('não está configurado');
    expect(el.querySelector('app-whatsapp form')).toBeNull();
  });
});

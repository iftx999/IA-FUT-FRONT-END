import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  entrarComo,
  formularioDe,
  providersDeTeste,
  usuarioDeTeste,
} from '../../../testing/autenticacao';
import { Sessao } from '../../core/auth/sessao';
import { DuasEtapas } from './duas-etapas';

const SITUACAO = '/api/v1/me/segundo-fator';
const INATIVA = { disponivel: true, obrigatorio: false, ativadoEm: null, codigosRestantes: 0 };
const ATIVA = { ...INATIVA, ativadoEm: '2026-12-11T12:00:00Z', codigosRestantes: 10 };

describe('DuasEtapas', () => {
  function montar(situacao: object, exigida = false) {
    TestBed.configureTestingModule({ providers: providersDeTeste() });
    const http = TestBed.inject(HttpTestingController);
    entrarComo('MEDICO', 't1', exigida);
    const fixture = TestBed.createComponent(DuasEtapas);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const responder = (corpo: object) => {
      http.expectOne(SITUACAO).flush(corpo);
      fixture.detectChanges();
    };
    responder(situacao);
    const clicar = (texto: string) => {
      [...raiz.querySelectorAll('button')].find((b) => b.textContent.trim() === texto)?.click();
      fixture.detectChanges();
    };
    const enviar = (valor: object) => {
      formularioDe(fixture).setValue(valor);
      raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { http, fixture, raiz, responder, clicar, enviar };
  }

  it('ativa: senha, chave, código e códigos de recuperação, com a sessão nova', () => {
    const t = montar(INATIVA, true);
    const sessao = TestBed.inject(Sessao);
    t.clicar('Ativar');
    t.enviar({ senha: 'a minha senha' });
    const inicio = t.http.expectOne(`${SITUACAO}/iniciar`);
    expect(inicio.request.body).toEqual({ senha: 'a minha senha' });
    inicio.flush({ segredo: 'ABCDEFGHIJ', endereco: 'otpauth://totp/x?secret=ABCDEFGHIJ' });
    t.fixture.detectChanges();
    expect(t.raiz.querySelector('code')?.textContent).toBe('ABCD EFGH IJ');
    expect(t.raiz.querySelector('app-qr-code path')?.getAttribute('d')).toContain('M4 4h1');

    t.enviar({ codigo: '000000' });
    t.http
      .expectOne(`${SITUACAO}/ativar`)
      .flush({ detail: 'Código incorreto' }, { status: 400, statusText: 'Bad Request' });
    t.fixture.detectChanges();
    expect(t.raiz.querySelector('[role=alert]')?.textContent).toContain('Código incorreto');

    t.enviar({ codigo: '123456' });
    t.http.expectOne(`${SITUACAO}/ativar`).flush({
      codigos: ['AAAAA-BBBBB', 'CCCCC-DDDDD'],
      sessao: { tokenAcesso: 't2', tipo: 'Bearer', expiraEmSegundos: 900 },
    });
    t.http.expectOne('/api/v1/me').flush(usuarioDeTeste('MEDICO'));
    t.responder(ATIVA);
    expect(sessao.token()).toBe('t2');
    expect(t.raiz.querySelectorAll('.codigos li')).toHaveLength(2);
    expect(sessao.deveAtivarDuasEtapas(), 'os códigos ficam na tela até a pessoa guardar').toBe(
      true,
    );

    t.clicar('Já guardei');
    expect(t.raiz.textContent).not.toContain('AAAAA-BBBBB');
    expect(t.raiz.textContent).toContain('Restam 10 códigos');
    t.http.verify();
  });

  it('desativa com um código', () => {
    const t = montar(ATIVA);
    t.clicar('Desativar');
    t.enviar({ codigo: 'AAAAA-BBBBB' });
    t.http.expectOne(`${SITUACAO}/desativar`).flush(null, { status: 204, statusText: 'ok' });
    t.responder(INATIVA);
    expect(t.raiz.textContent).toContain('Quem descobrir sua senha não');
    t.http.verify();
  });

  it('não oferece desativar a quem é obrigado, nem ativar sem configuração', () => {
    const obrigado = montar({ ...ATIVA, obrigatorio: true });
    expect(obrigado.raiz.textContent).not.toContain('Desativar');
    TestBed.resetTestingModule();
    const sem = montar({ ...INATIVA, disponivel: false });
    expect(sem.raiz.querySelector('button')).toBeNull();
  });
});

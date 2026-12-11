import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UsuarioDoClubeResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { descricaoDo, situacaoDe } from './rotulos';
import Usuarios from './usuarios';

const EU: UsuarioDoClubeResposta = {
  id: '1',
  nome: 'Teste',
  email: 'teste@clube.dev',
  perfil: 'GESTOR',
  situacao: 'ATIVO',
  conviteVenceEm: null,
  duasEtapas: false,
};
const ANA: UsuarioDoClubeResposta = {
  ...EU,
  id: '2',
  nome: 'Ana Lima',
  email: 'ana@clube.dev',
  perfil: 'ANALISTA',
};
const BIA: UsuarioDoClubeResposta = {
  ...ANA,
  id: '3',
  nome: 'Bia Reis',
  email: 'bia@clube.dev',
  situacao: 'CONVIDADO',
  conviteVenceEm: '2999-01-01T12:00:00Z',
};

describe('Usuarios', () => {
  let http: HttpTestingController;

  function montar(itens = [ANA, BIA, EU]) {
    TestBed.configureTestingModule({ providers: providersDeTeste() });
    http = TestBed.inject(HttpTestingController);
    entrarComo('GESTOR');
    const fixture = TestBed.createComponent(Usuarios);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const responderLista = (lista = itens) => {
      http
        .expectOne((r) => r.method === 'GET' && r.url === '/api/v1/usuarios')
        .flush({
          itens: lista,
          pagina: 0,
          tamanho: 20,
          totalItens: lista.length,
          totalPaginas: 1,
        });
      fixture.detectChanges();
    };
    responderLista();
    const botao = (nome: string) => {
      const achado = [...raiz.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').includes(nome),
      );
      if (!achado) throw new Error(`sem botão ${nome}`);
      return achado;
    };
    const historico = (id: string) => {
      http.expectOne(`/api/v1/usuarios/${id}/historico`).flush([]);
      fixture.detectChanges();
    };
    const clicar = (nome: string) => {
      botao(nome).click();
      fixture.detectChanges();
    };
    return { fixture, raiz, responderLista, clicar, historico };
  }

  afterEach(() => http.verify());

  it('mostra quem está com convite aberto e quem é você', () => {
    const { raiz } = montar();
    const linhas = [...raiz.querySelectorAll('.linha')].map((l) => l.textContent);
    expect(linhas[0]).not.toContain('Convite');
    expect(linhas[1]).toContain('Convite enviado');
    expect(linhas[2]).toContain('(você)');
  });

  it('convida e avisa que o e-mail saiu', () => {
    const { fixture, raiz, responderLista, clicar } = montar([EU]);
    clicar('Convidar pessoa');
    formularioDe(fixture).setValue({ nome: 'Bia Reis', email: 'bia@clube.dev', perfil: 'MEDICO' });
    fixture.detectChanges();
    expect(raiz.textContent).toContain('lê diagnósticos e tratamentos');
    raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/v1/usuarios');
    expect(req.request.body).toEqual({
      nome: 'Bia Reis',
      email: 'bia@clube.dev',
      perfil: 'MEDICO',
    });
    req.flush({ usuario: BIA, emailEnviado: true });
    responderLista([BIA, EU]);
    expect(raiz.querySelector('[role=status]')?.textContent).toContain(
      'Convite enviado para bia@clube.dev',
    );
  });

  it('encerra o acesso só depois de confirmar, e devolve', () => {
    const { fixture, raiz, clicar, historico } = montar();
    clicar('Ana Lima');
    historico('2');
    clicar('Encerrar o acesso');
    http.expectNone('/api/v1/usuarios/2/desativar');
    clicar('Confirmar encerramento');
    http.expectOne('/api/v1/usuarios/2/desativar').flush({ ...ANA, situacao: 'INATIVO' });
    historico('2');
    expect(raiz.querySelector('.linha')?.textContent).toContain('Sem acesso');

    clicar('Devolver o acesso');
    http.expectOne('/api/v1/usuarios/2/reativar').flush({ usuario: ANA, emailEnviado: false });
    historico('2');
    fixture.detectChanges();
    expect(raiz.querySelector('[role=status]')?.textContent).toContain('voltou a ter acesso');
  });

  it('muda o perfil e mostra o motivo quando o back-end recusa', () => {
    const { fixture, raiz, clicar, historico } = montar();
    clicar('Ana Lima');
    historico('2');
    formularioDe(fixture).patchValue({ perfil: 'GESTOR' });
    raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/v1/usuarios/2');
    expect(req.request.body).toEqual({ nome: 'Ana Lima', perfil: 'GESTOR' });
    req.flush({ detail: 'Motivo da recusa.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(raiz.querySelector('[role=alert]')?.textContent).toContain('Motivo da recusa.');
  });

  it('não oferece ao gestor mudar o próprio perfil nem encerrar o próprio acesso', () => {
    const { fixture, raiz, clicar, historico } = montar([EU]);
    clicar('Teste');
    historico('1');
    expect(formularioDe(fixture).controls['perfil'].disabled).toBe(true);
    expect(raiz.textContent).not.toContain('Encerrar o acesso');
    raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PUT');
    expect(req.request.body).toEqual({ nome: 'Teste', perfil: 'GESTOR' });
    req.flush(EU);
    historico('1');
  });

  it('descreve situação e eventos', () => {
    const agora = Date.parse('2026-12-10T12:00:00Z');
    expect(situacaoDe({ ...BIA, conviteVenceEm: '2026-12-10T11:00:00Z' }, agora)).toBe(
      'Convite vencido',
    );
    expect(situacaoDe(ANA, agora)).toBeNull();
    expect(
      descricaoDo({
        id: 'e',
        tipo: 'PERFIL_ALTERADO',
        autor: 'Teste',
        perfilAntes: 'ANALISTA',
        perfilDepois: 'MEDICO',
        ocorridoEm: '2026-12-10T11:00:00Z',
      }),
    ).toBe('Perfil: de Analista para Médico');
  });
});

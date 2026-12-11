import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LesaoResposta, PedidoDoTitularResposta } from '../../api/models';
import { Perfil } from '../../core/auth/perfis';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import CopiaDosDados from './copia-dos-dados';
import PedidosDoTitular from './pedidos';
import { rotuloPrazo, secoesClinicas } from './rotulos';

const PEDIDO: PedidoDoTitularResposta = {
  id: 'p1',
  atletaId: 'a1',
  atletaNome: 'João Pedro',
  tipo: 'ACESSO',
  detalhe: null,
  recebidoEm: '2026-01-01',
  prazo: '2026-01-16',
  vencido: true,
  situacao: 'ABERTO',
  registradoPor: 'Ana Lima',
  resposta: null,
  concluidoPor: null,
  concluidoEm: null,
};

const LESAO: LesaoResposta = {
  id: 'l1',
  atleta: { id: 'a1', nome: 'João Pedro', posicao: 'VOLANTE' },
  tipo: 'Entorse',
  data: '2026-03-01',
  previsaoRetorno: null,
  liberadaEm: '2026-03-20',
  situacao: 'LIBERADA',
  tratamentos: [
    {
      id: 't1',
      protocolo: 'Fisioterapia',
      inicio: '2026-03-02',
      fim: null,
      responsavel: 'Dra. Bia',
    },
  ],
};

function preparar(perfil: Perfil): HttpTestingController {
  TestBed.configureTestingModule({ providers: [...providersDeTeste(), provideRouter([])] });
  entrarComo(perfil);
  return TestBed.inject(HttpTestingController);
}

describe('rótulos dos dados pessoais', () => {
  it('diz quanto falta para o prazo', () => {
    expect(rotuloPrazo('2026-12-14', '2026-12-11')).toBe('vence em 3 dias');
    expect(rotuloPrazo('2026-12-11', '2026-12-11')).toBe('vence hoje');
    expect(rotuloPrazo('2026-12-10', '2026-12-11')).toBe('vencido há 1 dia');
  });

  it('monta lesões e tratamentos com um valor por coluna', () => {
    const [lesoes, tratamentos] = secoesClinicas([LESAO]);
    expect(lesoes.linhas).toEqual([['01/03/2026', 'Entorse', 'Liberada', '—', '20/03/2026']]);
    expect(tratamentos.linhas).toEqual([
      ['Entorse', 'Fisioterapia', '02/03/2026', '—', 'Dra. Bia'],
    ]);
    for (const s of [lesoes, tratamentos]) expect(s.linhas[0]).toHaveLength(s.colunas.length);
  });
});

describe('CopiaDosDados', () => {
  function montar(perfil: Perfil) {
    const http = preparar(perfil);
    const fixture = TestBed.createComponent(CopiaDosDados);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    http.expectOne('/api/v1/clube').flush({ nome: 'Clube Local' });
    return { http, fixture, raiz: fixture.nativeElement as HTMLElement };
  }

  it('mostra ao gestor as seções e o que ficou de fora, sem pedir dado clínico', () => {
    const { http, fixture, raiz } = montar('GESTOR');
    http.expectOne('/api/v1/atletas/a1/dados-pessoais').flush({
      atletaId: 'a1',
      atletaNome: 'João Pedro',
      geradaEm: '2026-12-11T12:00:00Z',
      secoes: [
        { titulo: 'Cadastro', finalidade: 'Elenco.', colunas: ['Nome'], linhas: [['João Pedro']] },
        { titulo: 'Contrato', finalidade: 'Vínculo.', colunas: ['Início'], linhas: [] },
      ],
      foraDaCopia: ['Lesões: com o médico.'],
    });
    fixture.detectChanges();

    expect(raiz.textContent).toContain('guardados por Clube Local');
    expect(raiz.querySelectorAll('table')).toHaveLength(1);
    expect(raiz.textContent).toContain('Nada registrado.');
    expect(raiz.textContent).toContain('Lesões: com o médico.');
    http.verify();
  });

  it('mostra ao médico só a parte clínica e imprime', () => {
    const { http, fixture, raiz } = montar('MEDICO');
    http.expectOne('/api/v1/atletas/a1').flush({ id: 'a1', nome: 'João Pedro' });
    http.expectOne('/api/v1/atletas/a1/lesoes').flush([LESAO]);
    fixture.detectChanges();

    expect(raiz.textContent).toContain('Cópia dos dados de saúde');
    expect(raiz.textContent).toContain('Entorse');
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    [...raiz.querySelectorAll('button')].find((b) => b.textContent.includes('Imprimir'))?.click();
    expect(imprimir).toHaveBeenCalled();
    http.verify();
  });
});

describe('PedidosDoTitular', () => {
  function montar(perfil: Perfil, atleta?: string) {
    const http = preparar(perfil);
    const fixture = TestBed.createComponent(PedidosDoTitular);
    if (atleta) fixture.componentRef.setInput('atleta', atleta);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const responder = (abertos: boolean, itens: PedidoDoTitularResposta[]) => {
      http
        .expectOne(
          (r) =>
            r.url === '/api/v1/pedidos-do-titular' &&
            String(r.params.get('abertos')) === String(abertos),
        )
        .flush({ itens, pagina: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 });
      fixture.detectChanges();
    };
    const botao = (texto: string) =>
      [...raiz.querySelectorAll('button')].find((b) => b.textContent.includes(texto));
    const clicar = (texto: string) => {
      botao(texto)?.click();
      fixture.detectChanges();
    };
    return { http, fixture, raiz, responder, botao, clicar };
  }

  it('destaca o vencido e conclui com a resposta', () => {
    const t = montar('GESTOR');
    t.responder(true, [PEDIDO]);
    expect(t.raiz.querySelector('.prazo.vencido')?.textContent).toContain('vencido há');

    t.clicar('Concluir');
    t.clicar('Concluir pedido');
    t.http.expectNone('/api/v1/pedidos-do-titular/p1/conclusao');
    formularioDe(t.fixture).patchValue({ resposta: 'Cópia entregue' });
    t.clicar('Concluir pedido');
    const envio = t.http.expectOne('/api/v1/pedidos-do-titular/p1/conclusao');
    expect(envio.request.body).toEqual({ situacao: 'ATENDIDO', resposta: 'Cópia entregue' });
    envio.flush({ ...PEDIDO, situacao: 'ATENDIDO', resposta: 'Cópia entregue' });
    t.fixture.detectChanges();
    t.responder(true, []);

    expect(t.raiz.querySelector('[role=status]')?.textContent).toContain('concluído');
    expect(t.raiz.textContent).toContain('Nenhum pedido esperando resposta.');
  });

  it('registra o pedido do atleta que veio da ficha e mostra a recusa do servidor', () => {
    const t = montar('GESTOR', 'a1');
    t.responder(true, []);
    for (const r of t.http.match((r) => r.url === '/api/v1/atletas')) r.flush({ itens: [] });
    t.fixture.detectChanges();

    formularioDe(t.fixture).patchValue({ tipo: 'CORRECAO' });
    const enviar = () => {
      t.raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
      const pedido = t.http.expectOne('/api/v1/atletas/a1/pedidos-do-titular');
      return pedido;
    };
    enviar().flush(
      { detail: 'Diga o que o atleta quer corrigir.' },
      { status: 400, statusText: 'Bad Request' },
    );
    t.fixture.detectChanges();
    expect(t.raiz.querySelector('[role=alert]')?.textContent).toContain('quer corrigir');

    enviar().flush({ ...PEDIDO, prazo: '2026-12-26' });
    t.fixture.detectChanges();
    expect(t.raiz.querySelector('[role=status]')?.textContent).toContain('Responda até 26/12/2026');
  });

  it('o médico só consulta', () => {
    const t = montar('MEDICO');
    t.responder(true, [PEDIDO]);
    expect(t.botao('Registrar pedido')).toBeUndefined();
    expect(t.botao('Concluir')).toBeUndefined();
    expect(t.raiz.textContent).toContain('Abrir parte de saúde');
  });
});

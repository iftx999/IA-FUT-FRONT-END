import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AtletaResposta } from '../../api/models';
import { entrarComo, formularioDe, providersDeTeste } from '../../../testing/autenticacao';
import { Perfil } from '../../core/auth/perfis';
import AtletaDetalhe from './atleta-detalhe';

const ATLETA: AtletaResposta = {
  id: 'a1',
  nome: 'João Pedro',
  posicao: 'VOLANTE',
  dataNascimento: '2000-05-10',
  status: 'APTO',
  ativo: true,
};

describe('AtletaDetalhe', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AtletaDetalhe],
      providers: [...providersDeTeste(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Histórico de cartões (coberto em historico-cartoes.spec.ts).
    http
      .match((r) => r.url.endsWith('/cartoes'))
      .forEach((r) =>
        r.flush({ itens: [], pagina: 0, tamanho: 20, totalItens: 0, totalPaginas: 0 }),
      );
    http.verify();
  });

  async function abrir(perfil: Perfil, id?: string) {
    entrarComo(perfil);
    const fixture = TestBed.createComponent(AtletaDetalhe);
    if (id) {
      fixture.componentRef.setInput('id', id);
    }
    fixture.detectChanges();
    if (id) {
      http.expectOne('/api/v1/atletas/' + id).flush(ATLETA);
      await fixture.whenStable();
      fixture.detectChanges();
    }
    return fixture;
  }

  it('perfil sem permissão vê os dados só para leitura e nenhum contrato', async () => {
    const fixture = await abrir('COMISSAO_TECNICA', 'a1');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent).toContain('João Pedro');
    expect(el.querySelector<HTMLInputElement>('input[formcontrolname=nome]')?.disabled).toBe(true);
    expect(el.querySelector('button[type=submit]')).toBeNull();
    expect(el.querySelector('app-contrato-atleta')).toBeNull();
    http.expectNone('/api/v1/atletas/a1/contrato');
  });

  it('GESTOR edita e vê a seção de contrato (vazia se não houver contrato)', async () => {
    const fixture = await abrir('GESTOR', 'a1');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector<HTMLInputElement>('input[formcontrolname=nome]')?.disabled).toBe(false);
    http
      .expectOne('/api/v1/atletas/a1/contrato')
      .flush(null, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.textContent).toContain('Nenhum contrato cadastrado.');
    expect(el.textContent).toContain('Inativar');
  });

  it('cadastro envia os dados e abre o atleta criado', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await abrir('GESTOR');
    const el = fixture.nativeElement as HTMLElement;
    const preencher = (seletor: string, valor: string) => {
      const campo = el.querySelector<HTMLInputElement>(seletor);
      if (!campo) throw new Error(seletor);
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    };
    preencher('input[formcontrolname=nome]', '  Carlos Souza ');
    formularioDe(fixture).controls['posicao'].setValue('GOLEIRO');
    preencher('input[formcontrolname=dataNascimento]', '1998-07-15');
    el.querySelector('form')?.dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/v1/atletas');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nome: 'Carlos Souza',
      posicao: 'GOLEIRO',
      dataNascimento: '1998-07-15',
    });
    req.flush({ ...ATLETA, id: 'novo-id', nome: 'Carlos Souza' });
    expect(navegar).toHaveBeenCalledWith(['/elenco', 'novo-id']);
  });

  it('não envia cadastro incompleto', async () => {
    const fixture = await abrir('GESTOR');
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
    http.expectNone('/api/v1/atletas');
  });
});

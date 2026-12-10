import { APIRequestContext, expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}
interface Notificacao {
  tipo: string;
  link: string | null;
  mensagem: string;
}

const LINHAS: [string, number][] = [
  ['G', 1],
  ['D', 4],
  ['M', 3],
  ['F', 3],
];
const TITULARES = [
  'Caio Braga',
  'Davi Rocha',
  'Enzo Prado',
  'Fabio Lins',
  'Gil Moreira',
  'Hugo Teles',
  'Igor Nunes',
  'Jonas Reis',
  'Kaue Dias',
  'Leo Farias',
  'Murilo Paz',
];

/** Escalação 4-3-3 no formato da API-Football, com os titulares na ordem goleiro, defesa, meio e ataque. */
function escalacao(time: { id: number; nome: string }, nomes: readonly string[]) {
  let n = 0;
  return {
    team: { id: time.id, name: time.nome },
    formation: '4-3-3',
    startXI: LINHAS.flatMap(([pos, quantos], linha) =>
      Array.from({ length: quantos }, (_, i) => {
        const nome = nomes[n++];
        return {
          player: { id: n, name: nome, number: n, pos, grid: `${linha + 1}:${quantos - i}` },
        };
      }),
    ),
    substitutes: ['Nilo Costa', 'Otto Ramos'].map((name, i) => ({
      player: { id: 50 + i, name, number: 50 + i, pos: 'M', grid: null },
    })),
  };
}

/**
 * T029: a fonte traz a escalação que o adversário usou; o campo alterna para ele sem recarregar, com selo
 * em cada jogador; a fonte corrige a escalação e a comissão recebe um alerta, uma vez, que abre o campo.
 * Precisa do back-end com API_FOOTBALL_URL apontando para e2e/api-football-local.mjs.
 */
test('campo do adversário: sem dado, selos e alerta de mudança', async ({
  page,
  request,
  isMobile,
}) => {
  test.setTimeout(300_000);
  const gestor = await api(request, 'gestor@local.dev');
  const comissao = await api(request, 'comissao@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const liga = 100_000 + (Math.floor(Date.now() / 1000) % 900_000);
  const clube = await gestor.get<{ time: Id & { nome: string } }>('/clube');
  const times = await gestor.get<{ itens: (Id & { nome: string })[] }>('/times?tamanho=100');
  const rivais = times.itens.filter((t) => t.id !== clube.time.id);
  const [rival, terceiro, semFonte] = [rivais[2], rivais[3], rivais[4]];
  const em = (horas: number) => new Date(Date.now() + horas * 3_600_000).toISOString();
  const temporada = new Date().getFullYear();
  const nomeDaLiga = `E2E Campo ${sufixo}`;
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: nomeDaLiga,
    temporada,
    tipo: 'PONTOS_CORRIDOS',
  });
  const partida = (rodada: number, horas: number, visitanteId: string) =>
    gestor.post<Id>('/partidas', {
      competicaoId: competicao.id,
      rodada,
      dataHora: em(horas),
      mandanteId: clube.time.id,
      visitanteId,
    });
  // Jogo passado do clube: é por ele que a fonte coleta a rodada. O próximo é contra o rival.
  await partida(1, -4, semFonte.id);
  const proxima = await partida(2, 1.5, rival.id);
  const depois = await partida(3, 30, semFonte.id);

  const daFonte = { id: 9001, nome: rival.nome };
  const outro = { id: 9002, nome: terceiro.nome };
  await gravarCenario(request, liga, nomeDaLiga, temporada, daFonte, outro, em(-5), TITULARES);

  let fonteId = '';
  try {
    const fonte = await gestor.post<Id>('/fontes', {
      nome: `API de mentira ${sufixo}`,
      tipo: 'API_ESPORTIVA',
      url: `https://v3.football.api-sports.io/fixtures?league=${liga}&season=${temporada}`,
      conector: 'api-football',
      direitoDeColetaConfirmado: true,
      pesoDeConfianca: 0.9,
      modoDeUso: 'ALIMENTA_RELATORIO',
      ativa: true,
      antecedenciasMin: [-180],
    });
    fonteId = fonte.id;

    interface Escalacao {
      semDado: string | null;
      titulares: { nome: string | null }[];
    }
    const provavel = () => comissao.get<Escalacao>(`/partidas/${proxima.id}/escalacao-provavel`);
    // A competição tem o mesmo nome do cadastro, então liga sozinha; senão, o teste liga pela revisão.
    await expect
      .poll(
        async () => {
          const revisao = await gestor.get<{ itens: (Id & { tipo: string; nome: string })[] }>(
            '/importacao/revisao?tamanho=100',
          );
          const pendente = revisao.itens.find(
            (i) => i.tipo === 'COMPETICAO' && i.nome === nomeDaLiga,
          );
          if (pendente) {
            await gestor.put(`/importacao/revisao/${pendente.id}`, { entidadeId: competicao.id });
          }
          return (await provavel()).titulares.length;
        },
        { timeout: 150_000, intervals: [3_000] },
      )
      .toBe(11);

    // O alerta compara com o que o monitor já viu: espera uma passada dele (10 s neste ambiente).
    await page.waitForTimeout(25_000);

    await entrar(page, 'comissao@local.dev');
    await page.goto(`/tatica?partida=${proxima.id}`);
    await expect(page.getByRole('heading', { name: 'Campo', exact: false }).first()).toBeVisible();
    await page.evaluate(() => Object.assign(window, { semRecarregar: true }));
    await page.getByRole('radio', { name: 'Adversário' }).click();
    await expect(page.getByRole('heading', { name: rival.nome, level: 2 })).toBeVisible();
    await expect(page.locator('.lugar')).toHaveCount(11);
    await expect(page.locator('.titulares app-selo-da-afirmacao')).toHaveCount(11);
    await expect(page.locator('.titulares app-selo-da-afirmacao').first()).toContainText(
      'Não confirmado',
    );
    await page.getByRole('button', { name: /Leo Farias/ }).click();
    await expect(page.locator('.cartao')).toContainText('Fadiga');
    await expect(page.locator('.cartao')).toContainText('Sem dado');
    await page.locator('.cartao app-selo-da-afirmacao button').click();
    await expect(page.locator('.menu-de-fontes')).toContainText(`API de mentira ${sufixo}`);
    await page.keyboard.press('Escape');
    await page.getByRole('radio', { name: 'Meu time' }).click();
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeVisible();
    expect(await page.evaluate(() => 'semRecarregar' in window)).toBe(true);

    // Adversário sem escalação em nenhuma fonte: "sem dado", sem time montado.
    await page.goto(`/tatica?partida=${depois.id}&lado=adversario`);
    await expect(page.locator('.sem-dado-no-campo')).toContainText('Sem dado');
    await expect(page.locator('.lugar')).toHaveCount(0);

    // A fonte corrige a escalação: sai Leo Farias, entra Vitor Sá.
    await gravarCenario(
      request,
      liga,
      nomeDaLiga,
      temporada,
      daFonte,
      outro,
      em(-5),
      TITULARES.map((n) => (n === 'Leo Farias' ? 'Vitor Sá' : n)),
    );
    const coletas = await gestor.get<{ itens: (Id & { fonte?: Id; fonteId?: string })[] }>(
      '/coletas?tamanho=100',
    );
    const coleta = coletas.itens.find((c) => (c.fonteId ?? c.fonte?.id) === fonteId);
    expect(coleta).toBeDefined();
    await gestor.post(`/coletas/${coleta!.id}/reexecutar`);

    const avisos = async () =>
      (await comissao.get<{ itens: Notificacao[] }>('/notificacoes?tamanho=50')).itens.filter(
        (n) => n.tipo === 'ESCALACAO' && n.link?.includes(proxima.id),
      );
    await expect
      .poll(async () => (await avisos()).length, { timeout: 120_000, intervals: [3_000] })
      .toBe(1);
    const [aviso] = await avisos();
    expect(aviso.mensagem).toContain('Entra: Vitor Sá.');
    expect(aviso.mensagem).toContain('Sai: Leo Farias.');

    await page.reload();
    const barra = isMobile ? page.getByRole('banner') : page.getByRole('complementary');
    await barra.locator('button.sino').click();
    await page
      .locator('.painel-sino .item:visible')
      .filter({ hasText: 'Escalação provável mudou' })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/tatica\\?partida=${proxima.id}&lado=adversario`));
    await expect(page.locator('.painel-sino .item:visible')).toHaveCount(0);
    await expect(page.locator('.lugar').filter({ hasText: 'Vitor Sá' })).toBeVisible();

    // Mais passadas do monitor não repetem o alerta.
    await page.waitForTimeout(25_000);
    expect(await avisos()).toHaveLength(1);
  } finally {
    for (const p of [proxima, depois]) {
      await gestor.put(`/partidas/${p.id}/resultado`, { situacao: 'ADIADA' });
    }
    if (fonteId) await gestor.put(`/fontes/${fonteId}/situacao`, { ativa: false });
  }
});

async function gravarCenario(
  request: APIRequestContext,
  liga: number,
  nome: string,
  temporada: number,
  rival: { id: number; nome: string },
  outro: { id: number; nome: string },
  dataHora: string,
  nomes: readonly string[],
) {
  const r = await request.post('http://localhost:8091/cenario', {
    data: {
      liga,
      nome,
      temporada,
      jogos: [
        {
          id: liga,
          rodada: 1,
          dataHora,
          situacao: 'FT',
          mandante: rival,
          visitante: outro,
          gols: [2, 1],
          lineups: [escalacao(rival, nomes)],
        },
      ],
    },
  });
  expect(r.ok()).toBeTruthy();
}

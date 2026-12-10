import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}
interface Notificacao {
  tipo: string;
  link: string | null;
  mensagem: string;
}

/**
 * T028: o jogo do clube termina, o sistema prepara sozinho o relatório do próximo adversário (T026) e
 * avisa; a comissão abre a notificação, vê o relatório com selo e fonte e exporta o PDF. Precisa do
 * serviço de IA na 8090 (LLM simulado) e do agendador do relatório automático ligado (padrão: 1 min).
 */
test('notificação leva ao relatório, que mostra selos e exporta em PDF', async ({
  page,
  request,
  browserName,
  isMobile,
}) => {
  test.setTimeout(300_000);
  const gestor = await api(request, 'gestor@local.dev');
  const comissao = await api(request, 'comissao@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const clube = await gestor.get<{ time: Id }>('/clube');
  const times = await gestor.get<{ itens: (Id & { nome: string })[] }>('/times?tamanho=100');
  const rivais = times.itens.filter((t) => t.id !== clube.time.id);
  const [anterior, proximo] = [rivais[0], rivais[1]];
  const hoje = new Date();
  const em = (horas: number) => new Date(hoje.getTime() + horas * 3_600_000).toISOString();
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E Relatório ${sufixo}`,
    temporada: hoje.getFullYear(),
    tipo: 'MATA_MATA',
  });
  const jogo = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 1,
    dataHora: em(-3),
    mandanteId: clube.time.id,
    visitanteId: anterior.id,
  });
  // O próximo jogo do clube vem logo depois: é dele o relatório.
  const seguinte = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 2,
    dataHora: em(2.5),
    mandanteId: proximo.id,
    visitanteId: clube.time.id,
  });
  await gestor.put(`/partidas/${jogo.id}/resultado`, {
    situacao: 'ENCERRADA',
    golsMandante: 2,
    golsVisitante: 1,
  });

  try {
    // O agendador gera e avisa a comissão.
    let link = '';
    await expect
      .poll(
        async () => {
          const r = await comissao.get<{ itens: Notificacao[] }>('/notificacoes?tamanho=20');
          link =
            r.itens.find((n) => n.tipo === 'RELATORIO_PRONTO' && n.link?.includes(seguinte.id))
              ?.link ?? '';
          return link;
        },
        { timeout: 200_000, intervals: [5_000] },
      )
      .toContain(`/calendario/partidas/${seguinte.id}/relatorio?versao=`);

    await entrar(page, 'comissao@local.dev');
    // No celular o menu lateral (com outro sino) fica recolhido fora da tela: vale o da barra do topo.
    const barra = isMobile ? page.getByRole('banner') : page.getByRole('complementary');
    await barra.locator('button.sino').click();
    await page
      .locator('.painel-sino .item:visible')
      .filter({ hasText: proximo.nome })
      .first()
      .click();

    await expect(page).toHaveURL(new RegExp(`/calendario/partidas/${seguinte.id}/relatorio`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText(proximo.nome, {
      ignoreCase: true,
    });
    await expect(page.getByRole('heading', { name: 'Como joga' })).toBeVisible();
    // Toda afirmação tem selo; o clube novo não tem dado do rival: há "sem dado" do sistema.
    const afirmacoes = page.locator('.afirmacoes li');
    const selos = page.locator('.afirmacoes app-selo-da-afirmacao button');
    await expect(selos).toHaveCount(await afirmacoes.count());
    await expect(page.getByRole('heading', { name: 'Sem dado' }).first()).toBeVisible();
    await expect(page.locator('.sem-dado li').first()).toBeVisible();
    if ((await selos.count()) > 0) {
      await selos.first().click();
      await expect(page.locator('.menu-de-fontes')).toContainText('De onde veio');
      await page.keyboard.press('Escape');
    }

    // Exportar: o botão chama a impressão do navegador; a folha de impressão gera o PDF.
    await page.evaluate(() => {
      Object.assign(window, {
        print: () => document.body.setAttribute('data-impresso', 'sim'),
      });
    });
    await page.getByRole('button', { name: 'Exportar PDF' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-impresso', 'sim');
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('button', { name: 'Exportar PDF' })).toBeHidden();
    await expect(page.getByRole('banner')).toBeHidden();
    await expect(page.getByRole('complementary')).toBeHidden();
    if (browserName === 'chromium') {
      const pdf = await page.pdf({ format: 'A4' });
      expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    }
  } finally {
    // Sai da agenda: um jogo futuro sobrando seria o "próximo jogo" da execução seguinte.
    await gestor.put(`/partidas/${seguinte.id}/resultado`, { situacao: 'ADIADA' });
  }
});

import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}

/**
 * T009: montar a escalação de um jogo com um atleta pendurado e confirmar o aviso imediato.
 * Cria o próprio cenário pela API: competição com suspensão no 2º amarelo, um jogo encerrado com
 * um amarelo (deixa o atleta pendurado) e o jogo a escalar. No fim, inativa os atletas criados.
 */
test('escalar pendurado avisa na hora e a escalação salva persiste', async ({
  page,
  request,
  isMobile,
}) => {
  const gestor = await api(request, 'gestor@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const clube = await gestor.get<{ time: Id }>('/clube');
  const times = await gestor.get<{ itens: Id[] }>('/times?tamanho=100');
  const adversario = times.itens.find((t) => t.id !== clube.time.id)!;
  const hoje = new Date();
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E Escalação ${sufixo}`,
    temporada: hoje.getFullYear(),
    tipo: 'MATA_MATA',
    amarelosParaSuspensao: 2,
  });
  const dias = (n: number) => new Date(hoje.getTime() + n * 86_400_000).toISOString();
  const jogoPassado = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 1,
    dataHora: dias(-2),
    mandanteId: clube.time.id,
    visitanteId: adversario.id,
  });
  await gestor.put(`/partidas/${jogoPassado.id}/resultado`, {
    situacao: 'ENCERRADA',
    golsMandante: 1,
    golsVisitante: 0,
  });
  const jogo = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 2,
    dataHora: dias(3),
    mandanteId: adversario.id,
    visitanteId: clube.time.id,
  });
  const nomes = Array.from({ length: 12 }, (_, i) => `E2E ${sufixo} ${String(i).padStart(2, '0')}`);
  const atletas: Id[] = [];
  for (const nome of nomes) {
    atletas.push(
      await gestor.post<Id>('/atletas', {
        nome,
        posicao: 'MEIO_CAMPO',
        dataNascimento: '2000-01-01',
      }),
    );
  }
  await gestor.post(`/partidas/${jogoPassado.id}/cartoes`, {
    atletaId: atletas[0].id,
    tipo: 'AMARELO',
  });

  try {
    await entrar(page, 'comissao@local.dev');
    await page.goto(`/tatica?partida=${jogo.id}`);
    await expect(page.getByRole('heading', { name: 'Escalação', level: 1 })).toBeVisible();

    // Pendurado: aviso imediato ao colocar no campo.
    await page.locator('button.linha', { hasText: nomes[0] }).click();
    await page.locator('app-campo-tatico button.livre').first().click();
    await expect(page.getByRole('alert')).toContainText(`${nomes[0]} está pendurado`);

    // Completa os 11 por toque e salva.
    for (const nome of nomes.slice(1, 11)) {
      await page.locator('button.linha', { hasText: nome }).click();
      await page.locator('app-campo-tatico button.livre').first().click();
    }
    await expect(page.locator('.contagem')).toHaveText('11/11');
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Escalação salva.')).toBeVisible();

    await page.reload();
    await expect(page.locator('.contagem')).toHaveText('11/11');
    await expect(page.locator('app-campo-tatico')).toContainText('E2E');
    await expect(page.locator('.lista-atencao')).toContainText(`${nomes[0]} está pendurado`);

    if (!isMobile) {
      // Arrastar com o mouse: do elenco para o banco.
      const origem = page.locator('button.linha', { hasText: nomes[11] });
      const destino = page.locator('#reservas');
      await origem.scrollIntoViewIfNeeded();
      const de = (await origem.boundingBox())!;
      const para = (await destino.boundingBox())!;
      await page.mouse.move(de.x + 20, de.y + de.height / 2);
      await page.mouse.down();
      await page.mouse.move(de.x + 30, de.y + de.height / 2, { steps: 5 });
      await page.mouse.move(para.x + 40, para.y + para.height / 2, { steps: 15 });
      await page.mouse.up();
      await expect(destino).toContainText(nomes[11]);
    }
  } finally {
    for (const a of atletas) await gestor.post(`/atletas/${a.id}/inativar`);
  }
});

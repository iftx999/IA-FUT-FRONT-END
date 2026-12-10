import { Locator, Page, expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}

/** Arrasta do centro do alvo até um ponto do campo (em % da esquerda e do topo). */
async function arrastar(page: Page, alvo: Locator, x: number, y: number, porToque: boolean) {
  const campo = page.locator('.campo-corpo app-campo-tatico .campo');
  // O gesto inteiro precisa caber na tela.
  await campo.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const a = (await alvo.boundingBox())!;
  const c = (await campo.boundingBox())!;
  const de = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const ate = { x: c.x + (c.width * x) / 100, y: c.y + (c.height * y) / 100 };
  const passos = 10;
  const ponto = (i: number) => ({
    x: de.x + ((ate.x - de.x) * i) / passos,
    y: de.y + ((ate.y - de.y) * i) / passos,
  });
  if (!porToque) {
    await page.mouse.move(de.x, de.y);
    await page.mouse.down();
    for (let i = 1; i <= passos; i++) await page.mouse.move(ponto(i).x, ponto(i).y);
    await page.mouse.up();
    return;
  }
  // Toque de verdade: se a página rolasse no meio do gesto, o navegador cancelaria o ponteiro.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [de] });
  for (let i = 1; i <= passos; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ponto(i)] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** T034: desenhar, salvar, reabrir, comparar as versões, simular e exportar, com mouse e com toque. */
test('campo avançado: posição livre, setas, versões, "e se" e imagem', async ({
  page,
  request,
  isMobile,
}) => {
  test.setTimeout(90_000);
  const gestor = await api(request, 'gestor@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const clube = await gestor.get<{ time: Id }>('/clube');
  const times = await gestor.get<{ itens: Id[] }>('/times?tamanho=100');
  const adversario = times.itens.find((t) => t.id !== clube.time.id)!;
  const dias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E Campo ${sufixo}`,
    temporada: new Date().getFullYear(),
    tipo: 'MATA_MATA',
    amarelosParaSuspensao: 2,
  });
  const passado = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 1,
    dataHora: dias(-2),
    mandanteId: clube.time.id,
    visitanteId: adversario.id,
  });
  await gestor.put(`/partidas/${passado.id}/resultado`, {
    situacao: 'ENCERRADA',
    golsMandante: 1,
    golsVisitante: 0,
  });
  const jogo = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 2,
    dataHora: dias(4),
    mandanteId: clube.time.id,
    visitanteId: adversario.id,
  });
  const nomes = Array.from({ length: 12 }, (_, i) => `T34 ${sufixo} ${String(i).padStart(2, '0')}`);
  const atletas: Id[] = [];
  for (const nome of nomes) {
    atletas.push(
      await gestor.post<Id>('/atletas', { nome, posicao: 'VOLANTE', dataNascimento: '2000-01-01' }),
    );
  }
  // O 11 fica pendurado: entra só no modo "e se".
  await gestor.post(`/partidas/${passado.id}/cartoes`, {
    atletaId: atletas[11].id,
    tipo: 'AMARELO',
  });
  await gestor.put(`/partidas/${jogo.id}/escalacao`, {
    formacao: '4-3-3',
    titulares: atletas.slice(0, 11).map((a) => a.id),
    reservas: [],
  });

  try {
    await entrar(page, 'comissao@local.dev');
    await page.goto(`/tatica?partida=${jogo.id}`);
    const campo = page.locator('.campo-corpo app-campo-tatico');
    const noCampo = (i: number) => campo.getByRole('button', { name: new RegExp(`${nomes[i]}$`) });
    await expect(page.locator('.contagem')).toHaveText('11/11');

    // Posição livre: o volante (vaga 5) vai para a esquerda, mais atrás.
    await page.getByRole('radio', { name: 'Posicionar' }).click();
    await arrastar(page, noCampo(5), 25, 72, isMobile);
    await expect(page.getByRole('button', { name: 'Voltar à formação' })).toBeVisible();

    // Setas: uma puxada do lateral e uma por toque simples.
    await page.getByRole('radio', { name: 'Setas' }).click();
    await page.getByRole('radio', { name: 'Apoio' }).click();
    await arrastar(page, noCampo(1), 88, 25, isMobile);
    await expect(page.locator('.lista-de-setas li')).toHaveCount(1);
    await page.getByRole('radio', { name: 'Marcação' }).click();
    if (isMobile) await noCampo(5).tap();
    else await noCampo(5).click();
    await expect(page.locator('.lista-de-setas li')).toHaveCount(2);

    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Escalação salva.')).toBeVisible();
    const salva = await gestor.get<{
      atual: {
        posicoes: { vaga: number; x: number; y: number }[];
        setas: { atletaId: string; funcao: string; x: number; y: number }[];
      };
    }>(`/partidas/${jogo.id}/escalacao`);
    expect(salva.atual.posicoes).toHaveLength(1);
    expect(salva.atual.posicoes[0].vaga).toBe(5);
    expect(Math.abs(salva.atual.posicoes[0].x - 25)).toBeLessThan(2);
    expect(Math.abs(salva.atual.posicoes[0].y - 28)).toBeLessThan(2);
    expect(salva.atual.setas.map((s) => s.funcao)).toEqual(['APOIO', 'MARCACAO']);
    expect(Math.abs(salva.atual.setas[0].x - 88)).toBeLessThan(2);
    expect(Math.abs(salva.atual.setas[0].y - 75)).toBeLessThan(2);

    // Reabre igual.
    await page.reload();
    await expect(campo.locator('svg.setas .linha')).toHaveCount(2);
    const vaga5 = campo.locator('#vaga-5');
    expect(await vaga5.evaluate((e) => parseFloat(e.style.left))).toBe(salva.atual.posicoes[0].x);

    // Versão B a partir da A, com o volante de volta ao lugar.
    await page.getByRole('radio', { name: 'Versão B' }).click();
    await page.getByRole('button', { name: 'Copiar da versão A' }).click();
    await page.getByRole('radio', { name: 'Posicionar' }).click();
    await page.getByRole('button', { name: 'Voltar à formação' }).click();
    await page.getByRole('button', { name: 'Comparar' }).click();
    await expect(page.locator('.comparacao app-campo-tatico')).toHaveCount(2);
    await expect(page.locator('.mudancas')).toContainText(nomes[5]);
    await expect(page.locator('.mudancas')).toContainText('VOL, mais à frente e mais à direita');
    await page.getByRole('button', { name: 'Fechar comparação' }).click();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('button', { name: 'Usar a versão B no jogo' })).toBeVisible();

    // E se: o pendurado entra, o aviso aparece e nada é gravado.
    await page.getByRole('button', { name: 'E se…' }).click();
    await page.locator('button.linha', { hasText: nomes[11] }).click();
    await noCampo(3).click();
    await expect(page.locator('.simulacao')).toContainText(`${nomes[11]} está pendurado`);
    const gravada = await gestor.get<{ versoes: { titulares: Id[] }[] }>(
      `/partidas/${jogo.id}/escalacao`,
    );
    for (const v of gravada.versoes) {
      expect(v.titulares.map((a) => a.id)).not.toContain(atletas[11].id);
    }
    await page.getByRole('button', { name: 'Descartar' }).click();
    await expect(noCampo(3)).toBeVisible();

    // Imagem: PNG com a seta do apoio na cor dela, no meio do caminho.
    const [arquivo] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar imagem' }).click(),
    ]);
    expect(arquivo.suggestedFilename()).toMatch(/^escalacao-.*-B\.png$/);
    const png = (await readFile(await arquivo.path())).toString('base64');
    const verdes = await page.evaluate(async (dados) => {
      const img = new Image();
      img.src = `data:image/png;base64,${dados}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 160, c.width, 1470);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 0xa5 && data[i + 1] === 0xf3 && data[i + 2] === 0xcf) n++;
      }
      return n;
    }, png);
    expect(verdes).toBeGreaterThan(1000);
  } finally {
    for (const a of atletas) await gestor.post(`/atletas/${a.id}/inativar`);
  }
});

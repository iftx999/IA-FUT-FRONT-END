import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}
interface Time extends Id {
  nome: string;
}

/**
 * T033: turno único entre 4 times, com a última rodada por jogar. O clube e B têm 4 pontos, A 3 e C 0.
 * Faltam clube x A e B x C. Serviço de IA com o LLM simulado.
 */
test('cenário da tabela: metas, próximos jogos e explicação', async ({ page, request }) => {
  const gestor = await api(request, 'gestor@local.dev');
  const clube = await gestor.get<{ time: Time }>('/clube');
  const times = await gestor.get<{ itens: Time[] }>('/times?tamanho=100');
  const [a, b, c] = times.itens.filter((t) => t.id !== clube.time.id).slice(10, 13);
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E Cenário ${Date.now().toString(36).slice(-5)}`,
    temporada: new Date().getFullYear(),
    tipo: 'PONTOS_CORRIDOS',
  });
  const jogo = async (rodada: number, m: Id, v: Id, placar: [number, number]) => {
    const p = await gestor.post<Id>('/partidas', {
      competicaoId: competicao.id,
      rodada,
      dataHora: new Date(Date.now() - (30 - rodada) * 86_400_000).toISOString(),
      mandanteId: m.id,
      visitanteId: v.id,
    });
    await gestor.put(`/partidas/${p.id}/resultado`, {
      situacao: 'ENCERRADA',
      golsMandante: placar[0],
      golsVisitante: placar[1],
    });
  };
  await jogo(1, clube.time, b, [1, 1]);
  await jogo(1, a, c, [2, 0]);
  await jogo(2, c, clube.time, [0, 1]);
  await jogo(2, a, b, [0, 1]);
  await gestor.put(`/competicoes/${competicao.id}/regras-classificacao`, {
    criterios: ['VITORIAS', 'SALDO_DE_GOLS', 'GOLS_PRO'],
    zonas: [
      { inicio: 1, fim: 1, nome: 'Título', cor: 'PRINCIPAL' },
      { inicio: 4, fim: 4, nome: 'Rebaixamento', cor: 'PERIGO' },
    ],
  });

  await entrar(page, 'analista@local.dev');
  await page.goto(`/calendario/classificacao?competicao=${competicao.id}`);
  const cenario = page.locator('app-cenario-da-tabela');
  // Faltam dois jogos no calendário: nada é afirmado.
  await expect(cenario).toContainText('O calendário parece incompleto');
  await expect(cenario.locator('.situacao')).toHaveCount(0);

  const ultimaRodada: Id[] = [];
  for (const [m, v] of [
    [clube.time, a],
    [b, c],
  ]) {
    const p = await gestor.post<Id>('/partidas', {
      competicaoId: competicao.id,
      rodada: 3,
      // Fora da janela do próximo jogo do clube, para não mexer nos outros testes.
      dataHora: new Date(Date.now() - 86_400_000).toISOString(),
      mandanteId: m.id,
      visitanteId: v.id,
    });
    ultimaRodada.push(p);
  }
  await page.reload();
  // Clube 4, B 4, A 3, C 0. Vencendo, o clube vai a 7; B também pode ir a 7.
  await expect(cenario.locator('.metas li').first()).toContainText('Ainda possível');
  // C chega no máximo a 3 pontos: o clube já escapou.
  await expect(cenario.locator('.metas li').nth(1)).toContainText('Já garantido');
  await expect(cenario.getByRole('row', { name: /Vencer/ })).toContainText('7');

  await cenario.getByRole('button', { name: 'Explicar em linguagem simples' }).click();
  await expect(cenario.getByRole('heading', { name: 'Em linguagem simples' })).toBeVisible();
  await expect(cenario.locator('.explicacao')).toContainText(`${clube.time.nome} está em`);
  await expect(cenario).not.toContainText('%');

  // Encerra os jogos para o do clube não virar o "próximo adversário" dos outros testes.
  for (const p of ultimaRodada) {
    await gestor.put(`/partidas/${p.id}/resultado`, {
      situacao: 'ENCERRADA',
      golsMandante: 0,
      golsVisitante: 0,
    });
  }
});

import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}

/**
 * T030: com o elenco cadastrado e a escalação salva, o relatório cruza o seu time com o adversário; a
 * comissão descarta uma sugestão com motivo, o descarte continua depois de recarregar e pode ser desfeito.
 * Precisa do serviço de IA na 8090 (LLM simulado).
 */
test('cruzamento: a comissão descarta uma sugestão e o registro fica', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const gestor = await api(request, 'gestor@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const clube = await gestor.get<{ time: Id }>('/clube');
  const times = await gestor.get<{ itens: Id[] }>('/times?tamanho=100');
  const rival = times.itens.filter((t) => t.id !== clube.time.id)[6];
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E Cruzamento ${sufixo}`,
    temporada: new Date().getFullYear(),
    tipo: 'PONTOS_CORRIDOS',
    amarelosParaSuspensao: 2,
  });
  const partida = (rodada: number, horas: number) =>
    gestor.post<Id>('/partidas', {
      competicaoId: competicao.id,
      rodada,
      dataHora: new Date(Date.now() + horas * 3_600_000).toISOString(),
      mandanteId: clube.time.id,
      visitanteId: rival.id,
    });
  const passada = await partida(1, -72);
  await gestor.put(`/partidas/${passada.id}/resultado`, {
    situacao: 'ENCERRADA',
    golsMandante: 1,
    golsVisitante: 0,
  });
  const proxima = await partida(2, 60);
  const nome = `Cruza ${sufixo}`;
  const atleta = await gestor.post<Id>('/atletas', {
    nome,
    posicao: 'VOLANTE',
    dataNascimento: '2000-01-01',
  });

  try {
    await gestor.post(`/partidas/${passada.id}/cartoes`, { atletaId: atleta.id, tipo: 'AMARELO' });
    await gestor.post(`/partidas/${proxima.id}/relatorios`);

    await entrar(page, 'comissao@local.dev');
    await page.goto(`/calendario/partidas/${proxima.id}/relatorio`);
    const cruzamento = page.locator('app-cruzamento');
    await expect(cruzamento).toContainText('não uma ordem');
    const sugestao = cruzamento.locator('.grupo.ATENCAO li', { hasText: nome });
    await expect(sugestao).toContainText('está pendurado');
    await expect(sugestao.locator('app-selo-da-afirmacao')).toContainText('Confirmado oficial');

    await sugestao.getByRole('button', { name: /^Descartar/ }).click();
    await page.getByRole('menuitem', { name: 'Já foi considerada' }).click();
    await expect(sugestao).toHaveCount(0);

    // Fica registrado: continua descartada ao recarregar e na versão seguinte do relatório.
    await gestor.post(`/partidas/${proxima.id}/relatorios`);
    await page.reload();
    await expect(page.locator('.etiqueta')).toContainText('Versão 2');
    const descartadas = cruzamento.locator('.descartadas');
    await descartadas.getByText('Descartadas pela comissão').click();
    const linha = descartadas.locator('li', { hasText: nome });
    await expect(linha).toContainText('Já foi considerada');
    await linha.getByRole('button', { name: 'Desfazer' }).click();
    await expect(sugestao).toHaveCount(1);
  } finally {
    await gestor.post(`/atletas/${atleta.id}/inativar`);
    await gestor.put(`/partidas/${proxima.id}/resultado`, { situacao: 'ADIADA' });
  }
});

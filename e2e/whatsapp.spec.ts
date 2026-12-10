import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

interface Id {
  id: string;
}
interface Mensagem {
  modelo: string;
  parametros: string[];
}

/**
 * T031: o usuário autoriza, confirma o número pelo código, escolhe um alerta e recebe no WhatsApp; ao
 * responder SAIR, para de receber. Precisa do back-end com as variáveis WHATSAPP_* do CI.
 */
test('WhatsApp: autorizar, confirmar, receber e sair', async ({ page, request }) => {
  const gestor = await api(request, 'gestor@local.dev');
  const sufixo = Date.now().toString(36).slice(-5);
  const numero = `55859${String(Date.now()).slice(-8)}`;
  const recebidas = async (modelo: string) => {
    const r = await request.get(
      `http://localhost:8092/mensagens?para=${encodeURIComponent('+' + numero)}`,
    );
    return ((await r.json()) as Mensagem[]).filter((m) => m.modelo === modelo);
  };

  await entrar(page, 'comissao@local.dev');
  await page.goto('/notificacoes/preferencias');
  const caixa = page.locator('app-whatsapp');
  await caixa.getByLabel('Seu celular, com DDD').fill(numero.slice(2));
  await caixa.getByRole('checkbox').check();
  await caixa.getByRole('button', { name: 'Receber código' }).click();
  await expect(caixa).toContainText(`•••• ${numero.slice(-4)}`);
  const [codigo] = await recebidas('gf_codigo');
  await caixa.getByLabel('Código de 6 números').fill(codigo.parametros[0]);
  await caixa.getByRole('button', { name: 'Confirmar número' }).click();
  await expect(caixa).toContainText('Ligado');

  await page.getByRole('checkbox', { name: 'Pendurado por WhatsApp' }).check();
  await page.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect(page.getByText('Preferências salvas.')).toBeVisible();

  // Um amarelo em competição que suspende no segundo: o atleta fica pendurado.
  const clube = await gestor.get<{ time: Id }>('/clube');
  const times = await gestor.get<{ itens: Id[] }>('/times?tamanho=100');
  const competicao = await gestor.post<Id>('/competicoes', {
    nome: `E2E WhatsApp ${sufixo}`,
    temporada: new Date().getFullYear(),
    tipo: 'PONTOS_CORRIDOS',
    amarelosParaSuspensao: 2,
  });
  const jogo = await gestor.post<Id>('/partidas', {
    competicaoId: competicao.id,
    rodada: 1,
    dataHora: new Date(Date.now() - 96 * 3_600_000).toISOString(),
    mandanteId: clube.time.id,
    visitanteId: times.itens.filter((t) => t.id !== clube.time.id)[7].id,
  });
  await gestor.put(`/partidas/${jogo.id}/resultado`, {
    situacao: 'ENCERRADA',
    golsMandante: 1,
    golsVisitante: 0,
  });
  const nome = `Zap ${sufixo}`;
  const atleta = await gestor.post<Id>('/atletas', {
    nome,
    posicao: 'VOLANTE',
    dataNascimento: '2000-01-01',
  });
  try {
    await gestor.post(`/partidas/${jogo.id}/cartoes`, { atletaId: atleta.id, tipo: 'AMARELO' });
    await expect
      .poll(async () => (await recebidas('gf_pendurado')).map((m) => m.parametros[0]), {
        timeout: 20_000,
      })
      .toEqual([`${nome} está pendurado`]);

    // O usuário responde SAIR no WhatsApp: a Meta avisa pelo webhook assinado.
    const corpo = JSON.stringify({
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: { messages: [{ from: numero, type: 'text', text: { body: 'SAIR' } }] },
            },
          ],
        },
      ],
    });
    const assinatura = createHmac('sha256', 'segredo-de-mentira').update(corpo).digest('hex');
    const retorno = await request.post('http://localhost:8080/api/v1/whatsapp/webhook', {
      headers: {
        'Content-Type': 'application/json',
        'X-Hub-Signature-256': `sha256=${assinatura}`,
      },
      data: Buffer.from(corpo),
    });
    expect(retorno.ok()).toBeTruthy();
    await page.reload();
    await expect(caixa.getByRole('button', { name: 'Receber código' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'WhatsApp' })).toHaveCount(0);
  } finally {
    await gestor.post(`/atletas/${atleta.id}/inativar`);
  }
});

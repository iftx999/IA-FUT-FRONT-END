import { expect, test } from '@playwright/test';
import { api, entrar } from './apoio';

test('pedido do atleta: registrar, entregar a cópia, parte de saúde e concluir (T040)', async ({
  page,
  browser,
  request,
}, info) => {
  const marca = `${info.project.name} ${Date.now()}`;
  const nome = `Atleta ${marca}`;
  const diagnostico = `Entorse ${marca}`;
  const gestor = await api(request, 'gestor@local.dev');
  const { id } = await gestor.post<{ id: string }>('/atletas', {
    nome,
    posicao: 'VOLANTE',
    dataNascimento: '2000-05-10',
  });
  await gestor.put(`/atletas/${id}/contrato`, { inicio: '2026-01-01', fim: '2027-12-31' });
  const medico = await api(request, 'medico@local.dev');
  await medico.post(`/atletas/${id}/lesoes`, { tipo: diagnostico, data: '2026-03-01' });

  await entrar(page, 'gestor@local.dev');
  await page.goto(`/elenco/${id}`);
  await page.getByRole('link', { name: 'Cópia dos dados' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nome);
  await expect(page.getByRole('region', { name: 'Contrato' })).toContainText('31/12/2027');
  await expect(page.getByRole('main')).not.toContainText(diagnostico);

  // No papel só sai a cópia: sem menu nem botões.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('link', { name: 'Registrar pedido' }).click();
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(page.getByRole('status')).toContainText(`Pedido de ${nome} registrado`);

  const contexto = await browser.newContext({ baseURL: info.project.use.baseURL });
  const doMedico = await contexto.newPage();
  await entrar(doMedico, 'medico@local.dev');
  await doMedico.goto('/dados-pessoais');
  const pedido = doMedico.getByRole('listitem').filter({ hasText: nome });
  await expect(pedido.getByRole('button')).toHaveCount(0);
  await pedido.getByRole('link', { name: 'Abrir parte de saúde' }).click();
  await expect(doMedico.getByRole('region', { name: 'Lesões' })).toContainText(diagnostico);
  await contexto.close();

  const linha = page.getByRole('listitem').filter({ hasText: nome });
  await linha.getByRole('button', { name: 'Concluir' }).click();
  await linha.getByLabel('O que foi respondido ao atleta').fill('Cópia entregue em mãos');
  await linha.getByRole('button', { name: 'Concluir pedido' }).click();
  await expect(page.getByRole('status')).toContainText('concluído');
  await page.getByRole('radio', { name: 'Concluídos' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: nome })).toContainText(
    'Cópia entregue em mãos',
  );
});

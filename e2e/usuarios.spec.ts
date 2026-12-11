import { expect, test } from '@playwright/test';
import { api, entrar, linkPara } from './apoio';

test('convite, perfil, troca e recuperação de senha, e fim do acesso (T037)', async ({
  page,
  browser,
  request,
}, info) => {
  const email = `pessoa-${info.project.name}-${Date.now()}@e2e.dev`;
  const nome = `Pessoa ${Date.now()}`;

  await entrar(page, 'gestor@local.dev');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: 'Convidar pessoa' }).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Perfil').click();
  await page.getByRole('option', { name: 'Analista' }).click();
  await page.getByRole('button', { name: 'Enviar convite' }).click();
  await expect(page.getByRole('status')).toContainText(`Convite enviado para ${email}`);

  // A pessoa, em outro aparelho.
  const contexto = await browser.newContext({ baseURL: info.project.use.baseURL });
  const pessoa = await contexto.newPage();
  const convite = await linkPara(page, email, /acesso/);
  await pessoa.goto(convite);
  await expect(pessoa.getByRole('heading', { name: 'Boas-vindas' })).toBeVisible();
  await pessoa.getByLabel('Senha nova').fill('primeira senha boa');
  await pessoa.getByRole('button', { name: 'Salvar e entrar' }).click();
  await expect(pessoa).toHaveURL(/inicio/);

  await pessoa.goto('/minha-conta');
  await pessoa.getByLabel('Senha atual').fill('primeira senha boa');
  await pessoa.getByLabel('Senha nova').fill('segunda senha boa');
  await pessoa.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(pessoa.getByRole('status')).toContainText('Senha trocada');
  await pessoa.reload();
  await expect(pessoa.getByRole('heading', { name: 'Minha conta' })).toBeVisible();

  await contexto.clearCookies();
  await pessoa.goto('/login');
  await pessoa.getByRole('link', { name: 'Esqueci a senha' }).click();
  await pessoa.getByLabel('E-mail').fill(email);
  await pessoa.getByRole('button', { name: 'Enviar link' }).click();
  await expect(pessoa.getByRole('status')).toContainText('o link chega em instantes');
  await pessoa.goto(await linkPara(page, email, /nova senha/));
  await pessoa.getByLabel('Senha nova').fill('terceira senha boa');
  await pessoa.getByRole('button', { name: 'Salvar e entrar' }).click();
  await expect(pessoa).toHaveURL(/inicio/);

  // Convite usado não abre de novo.
  await pessoa.goto('/login');
  await pessoa.goto(convite);
  await expect(pessoa.getByRole('heading', { name: 'Este link não vale mais' })).toBeVisible();

  // O gestor encerra o acesso: a sessão da pessoa não renova mais.
  const gestor = await api(request, 'gestor@local.dev');
  const { itens } = await gestor.get<{ itens: { id: string; email: string }[] }>(
    '/usuarios?tamanho=100',
  );
  const id = itens.find((u) => u.email === email)?.id;
  expect(id).toBeTruthy();
  await page.goto('/usuarios');
  await page.getByRole('button', { name: new RegExp(nome) }).click();
  await page.getByRole('button', { name: 'Encerrar o acesso' }).click();
  await page.getByRole('button', { name: 'Confirmar encerramento' }).click();
  await expect(page.getByRole('status')).toContainText('não acessa mais o clube');
  await pessoa.goto('/inicio');
  await expect(pessoa).toHaveURL(/login/);
  await contexto.close();
});

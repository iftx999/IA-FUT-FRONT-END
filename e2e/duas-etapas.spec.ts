import { createHmac } from 'node:crypto';
import { Page, expect, test } from '@playwright/test';
import { api, entrar, linkPara } from './apoio';

const SENHA_DA_PESSOA = 'uma frase comprida';

/** O que o aplicativo autenticador faz (RFC 6238). */
function codigoDe(chave: string, intervalosAFrente = 0): string {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...chave.replace(/\s/g, '')]
    .map((l) => letras.indexOf(l).toString(2).padStart(5, '0'))
    .join('');
  const segredo = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const passo = Buffer.alloc(8);
  passo.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + intervalosAFrente));
  const resumo = createHmac('sha1', segredo).update(passo).digest();
  const numero = resumo.readUInt32BE(resumo[19] & 15) & 0x7fffffff;
  return String(numero % 1_000_000).padStart(6, '0');
}

async function senhaCerta(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(SENHA_DA_PESSOA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Confirme que é você' })).toBeVisible();
}

test('duas etapas: ativar, entrar com código e com recuperação, e o gestor remove (T041)', async ({
  page,
  browser,
  request,
}, info) => {
  const email = `duas-${info.project.name}-${Date.now()}@e2e.dev`;
  const nome = `Duas ${Date.now()}`;
  const gestor = await api(request, 'gestor@local.dev');
  await gestor.post('/usuarios', { nome, email, perfil: 'ANALISTA' });

  const contexto = await browser.newContext({ baseURL: info.project.use.baseURL });
  const pessoa = await contexto.newPage();
  await pessoa.goto(await linkPara(page, email, /acesso/));
  await pessoa.getByLabel('Senha nova').fill(SENHA_DA_PESSOA);
  await pessoa.getByRole('button', { name: 'Salvar e entrar' }).click();
  await expect(pessoa).toHaveURL(/inicio/);

  await pessoa.goto('/minha-conta');
  const painel = pessoa.getByRole('region', { name: 'Verificação em duas etapas' });
  await painel.getByRole('button', { name: 'Ativar' }).click();
  await painel.getByLabel('Senha', { exact: true }).fill(SENHA_DA_PESSOA);
  await painel.getByRole('button', { name: 'Continuar' }).click();
  const chave = await painel.locator('code').innerText();
  await expect(painel.getByRole('link', { name: /Abra no aplicativo/ })).toHaveAttribute(
    'href',
    /^otpauth:\/\/totp\//,
  );
  await painel.getByLabel('Código', { exact: true }).fill(codigoDe(chave));
  await painel.getByRole('button', { name: 'Ativar' }).click();
  await expect(painel.locator('.codigos li')).toHaveCount(10);
  const recuperacao = await painel.locator('.codigos li').allInnerTexts();
  await painel.getByRole('button', { name: 'Já guardei' }).click();
  // A sessão nova continua valendo depois de recarregar.
  await pessoa.reload();
  await expect(painel).toContainText('Restam 10 códigos');

  await contexto.clearCookies();
  await senhaCerta(pessoa, email);
  await pessoa.getByLabel('Código').fill('000000');
  await pessoa.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(pessoa.getByRole('alert')).toContainText('Código incorreto');
  await pessoa.getByLabel('Código').fill(codigoDe(chave, 1));
  await pessoa.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(pessoa).toHaveURL(/inicio/);

  await contexto.clearCookies();
  await senhaCerta(pessoa, email);
  await pessoa.getByLabel('Código').fill(recuperacao[0].toLowerCase());
  await pessoa.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(pessoa).toHaveURL(/inicio/);

  await entrar(page, 'gestor@local.dev');
  await page.goto('/usuarios');
  const linha = page.getByRole('listitem').filter({ hasText: nome });
  await expect(linha).toContainText('Duas etapas');
  await linha.getByRole('button', { name: new RegExp(nome) }).click();
  await linha.getByRole('button', { name: 'Remover verificação' }).click();
  await linha.getByRole('button', { name: 'Confirmar remoção' }).click();
  await expect(page.getByRole('status')).toContainText('volta a entrar só com a senha');
  await pessoa.reload();
  await expect(pessoa).toHaveURL(/login/);
  await contexto.close();
});

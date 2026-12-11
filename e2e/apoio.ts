import { APIRequestContext, Page, expect } from '@playwright/test';

/** Senha dos usuários de desenvolvimento (perfil local do back-end). */
export const SENHA = 'gestor-local-123';
const API = 'http://localhost:8080/api/v1';

/** Cliente da API autenticado, para preparar o cenário sem passar pela tela. */
export async function api(request: APIRequestContext, email: string) {
  const login = await request.post(`${API}/auth/login`, { data: { email, senha: SENHA } });
  expect(login.ok()).toBeTruthy();
  const { tokenAcesso } = (await login.json()) as { tokenAcesso: string };
  const headers = { Authorization: `Bearer ${tokenAcesso}` };
  async function chamar<T>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, data?: unknown) {
    const r = await request.fetch(`${API}${caminho}`, { method: metodo, headers, data });
    expect(r.ok(), `${metodo} ${caminho}: ${r.status()} ${await r.text()}`).toBeTruthy();
    const texto = await r.text();
    return (texto ? JSON.parse(texto) : null) as T;
  }
  return {
    get: <T>(caminho: string) => chamar<T>('GET', caminho),
    post: <T>(caminho: string, data?: unknown) => chamar<T>('POST', caminho, data),
    put: <T>(caminho: string, data?: unknown) => chamar<T>('PUT', caminho, data),
  };
}

export async function entrar(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/login/);
}

const CAIXA = process.env['MAILPIT_URL'] ?? 'http://localhost:8025';

/** Link mais novo que chegou para a pessoa na caixa de e-mail de teste. */
export async function linkPara(page: Page, email: string, assunto: RegExp): Promise<string> {
  let link = '';
  await expect
    .poll(
      async () => {
        const busca = await page.request.get(
          `${CAIXA}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        );
        const { messages } = (await busca.json()) as {
          messages: { ID: string; Subject: string }[];
        };
        const recebida = messages.find((m) => assunto.test(m.Subject));
        if (!recebida) return '';
        const inteira = await page.request.get(`${CAIXA}/api/v1/message/${recebida.ID}`);
        const { Text } = (await inteira.json()) as { Text: string };
        link = /\/definir-senha#[\w-]+/.exec(Text)?.[0] ?? '';
        return link;
      },
      { timeout: 15_000 },
    )
    .not.toBe('');
  return link;
}

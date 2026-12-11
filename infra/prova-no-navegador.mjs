// Prova da implantação (T039): aceita o convite, entra e abre as telas do site publicado, falhando se algo
// violar a política de segurança de conteúdo. Uso: node prova-no-navegador.mjs <site> </definir-senha#...>
import { chromium } from '@playwright/test';

const [site, convite] = process.argv.slice(2);
const TELAS = [
  'inicio',
  'elenco',
  'tatica',
  'carga',
  'notificacoes',
  'disciplina',
  'calendario',
  'calendario/classificacao',
  'clube',
  'fontes',
  'usuarios',
  'minha-conta',
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ ignoreHTTPSErrors: true, baseURL: site });
const problemas = [];
pagina.on('console', (m) => {
  if (/Content Security Policy/i.test(m.text())) problemas.push(m.text());
});
pagina.on('pageerror', (e) => problemas.push(`${e}`));
pagina.on('response', (r) => {
  if (r.status() === 429 || r.status() >= 500) problemas.push(`${r.status()} em ${r.url()}`);
});

try {
  await pagina.goto(convite);
  await pagina.getByLabel('Senha nova').fill('uma senha de prova');
  await pagina.getByRole('button', { name: 'Salvar e entrar' }).click();
  await pagina.waitForURL(/inicio/);
  for (const tela of TELAS) {
    // Recarregar do zero também prova a rota direta e a sessão pelo cookie seguro.
    await pagina.goto(`/${tela}`);
    await pagina.locator('h1').first().waitFor();
    await pagina.waitForLoadState('networkidle');
    if (!new URL(pagina.url()).pathname.startsWith(`/${tela}`)) {
      problemas.push(`/${tela} foi parar em ${pagina.url()}`);
    }
  }
  const folhas = await pagina.evaluate(() =>
    [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.media),
  );
  if (!folhas.length || folhas.includes('print')) problemas.push('folha de estilo não aplicada');
  if (process.env.PRINT) await pagina.screenshot({ path: process.env.PRINT });
} finally {
  await navegador.close();
}
if (problemas.length) {
  console.error([...new Set(problemas)].join('\n'));
  process.exit(1);
}
console.log(`${TELAS.length} telas abertas sem erro`);

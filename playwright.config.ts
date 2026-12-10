import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta dos fluxos críticos. Precisam do back-end rodando na 8080 (de preferência
 * `./mvnw spring-boot:test-run`, com banco descartável, porque os testes criam dados) e sobem o
 * front sozinhos, se ele ainda não estiver na 4200.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // Os projetos dividem o mesmo clube: em paralelo, os jogos de um virariam o "próximo jogo" do outro.
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4200',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npm start',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    // API-Football de mentira (T029): o back-end precisa subir com API_FOOTBALL_URL=http://localhost:8091.
    {
      command: 'node e2e/api-football-local.mjs',
      url: 'http://localhost:8091/saude',
      reuseExistingServer: true,
    },
    // WhatsApp de mentira (T031): o back-end precisa subir com WHATSAPP_URL=http://localhost:8092/v27.0.
    {
      command: 'node e2e/whatsapp-local.mjs',
      url: 'http://localhost:8092/saude',
      reuseExistingServer: true,
    },
  ],
});

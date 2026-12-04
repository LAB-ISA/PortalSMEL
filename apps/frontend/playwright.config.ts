import { defineConfig, devices } from "@playwright/test";

const PORTA = 3200;

/**
 * Testes de tela (e2e) sobre o build de produção. `pnpm --filter frontend test:e2e` gera o build, sobe o
 * `next start` e roda no Chromium. Por padrão simula "reduzir movimento" (sem a abertura animada no caminho);
 * o teste da abertura liga o movimento só para ele.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm build && pnpm start -p ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
  },
});

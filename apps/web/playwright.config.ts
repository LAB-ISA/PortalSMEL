import { defineConfig, devices } from "@playwright/test";

const PORTA = 3200;
const API = "http://localhost:3334/api";

/**
 * Testes de tela (e2e) sobre o build de produção, com a API de verdade. `pnpm --filter web test:e2e` sobe a API
 * na 3334 com o banco festival_verao_e2e (scripts/e2e-api.mjs: migrations + seeds, sem apagar nada), gera o build
 * do front, sobe o `next start` e roda no Chromium. O projeto `setup` entra como Marina (cidadã) e Carla (painel)
 * e guarda as sessões em e2e/.auth/. Por padrão simula "reduzir movimento".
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
    { name: "setup", testMatch: /autenticacao\.setup\.ts/ },
    { name: "computador", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    { name: "celular", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
  ],
  webServer: [
    {
      command: "node ../../scripts/e2e-api.mjs",
      url: `${API}/health`,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm start -p ${PORTA}`,
      url: `http://localhost:${PORTA}`,
      env: { API_URL: API, SITE_URL: `http://localhost:${PORTA}` },
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

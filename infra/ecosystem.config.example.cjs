// Exemplo de PM2 para o Festival de Verão. Copie para a RAIZ do projeto no servidor como ecosystem.config.cjs, ajuste
// APP_DIR e suba com:  pm2 start ecosystem.config.cjs && pm2 save
//
// Pontos que não podem mudar:
//  - `cwd` de cada app: o Next e o Nest leem o .env da pasta onde sobem. Em outra pasta, o app sobe SEM as variáveis.
//  - Nada de segredo aqui: eles ficam nos .env de cada app (que não vão para o git).
//  - `instances: 1`: o limite de tentativas de login fica na memória da API (ver "PM2" em infra/README.md).
const APP_DIR = "/var/www/festival-de-verao"; // TROQUE pela pasta do projeto no servidor

module.exports = {
  apps: [
    {
      name: "festival-backend",
      cwd: `${APP_DIR}/apps/api`,
      script: "dist/main.js",
      instances: 1,
      exec_mode: "fork",
      env: { NODE_ENV: "production" },
      max_memory_restart: "500M",
      kill_timeout: 10000,
    },
    {
      name: "festival-frontend",
      cwd: `${APP_DIR}/apps/web`,
      script: "node_modules/next/dist/bin/next",
      // -H 127.0.0.1: só o nginx (na mesma máquina) alcança o Next. A porta vem do PORT no apps/web/.env (ex.: 3000).
      args: "start -H 127.0.0.1",
      instances: 1,
      exec_mode: "fork",
      env: { NODE_ENV: "production" },
      max_memory_restart: "500M",
    },
  ],
};

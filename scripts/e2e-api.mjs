// Sobe a API do Nest para os testes de tela (Playwright) com um banco só de teste: festival_verao_e2e.
// 1) garante o MySQL (mesmo script do `pnpm dev`); 2) cria o banco de teste se faltar e aplica as migrations;
// 3) roda o seed normal e o de exemplo (Marina Costa + Theo; admin Carla); 4) faz o build do back e o inicia na 3334.
// Nada aqui apaga dados: os seeds são idempotentes e os testes usam e-mail/CPF únicos a cada execução.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureMysql } from "./dev-services.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACK = path.join(RAIZ, "apps/backend");
export const BANCO_E2E = "festival_verao_e2e";
/** Os e-mails da API de teste vão para este arquivo (um JSON por linha); o Playwright lê os links dali. */
export const ARQUIVO_EMAILS_E2E = path.join(BACK, "storage-e2e/emails.jsonl");
const URL_PADRAO = `mysql://root:festival_dev@127.0.0.1:3306/${BANCO_E2E}`;

/** Mesmo servidor e usuário do DATABASE_URL de dev (apps/backend/.env), trocando só o nome do banco. */
export function urlDoBancoE2e(urlDev) {
  if (!urlDev) return URL_PADRAO;
  const u = new URL(urlDev);
  u.pathname = `/${BANCO_E2E}`;
  return u.toString();
}

function lerUrlDev() {
  if (process.env.E2E_DATABASE_URL) return null;
  try {
    const linha = readFileSync(path.join(BACK, ".env"), "utf8")
      .split("\n")
      .find((l) => l.startsWith("DATABASE_URL="));
    return linha ? linha.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "") : null;
  } catch {
    return null;
  }
}

export function envE2e(databaseUrl) {
  return {
    ...process.env,
    NODE_ENV: "test",
    DATABASE_URL: databaseUrl,
    PORT: "3334",
    FESTIVAL_EDITION_YEAR: "2027",
    FRONTEND_URL: "http://localhost:3200",
    ADMIN_JWT_SECRET: "e2e-admin-segredo-de-teste-com-32-caracteres-ou-mais",
    ADMIN_JWT_EXPIRES_IN: "8h",
    USER_JWT_SECRET: "e2e-usuario-segredo-de-teste-com-32-caracteres-ou-mais",
    USER_JWT_EXPIRES_IN: "7d",
    ADMIN_INITIAL_NAME: "Carla Menezes",
    ADMIN_INITIAL_EMAIL: "carla.menezes@organizacao.exemplo",
    ADMIN_INITIAL_PASSWORD: "painel2027",
    PRIVATE_STORAGE_PATH: "./storage-e2e",
    PUBLIC_STORAGE_PATH: "./storage-e2e-publico",
    MAX_UPLOAD_SIZE_BYTES: "10485760",
    SMTP_HOST: "",
    MAIL_CAPTURA_ARQUIVO: ARQUIVO_EMAILS_E2E,
    // Todos os testes chamam a API do mesmo IP (o servidor do Next); com o limite normal (60/min) eles se atrapalham.
    THROTTLE_LIMIT: "2000",
    // As rotas de conta têm limite próprio por IP (ex.: 10 confirmações em 15 min). Com o proxy confiável, cada conta
    // criada pelos testes manda o próprio X-Forwarded-For (e2e/contas.ts), como pessoas diferentes atrás do nginx.
    TRUST_PROXY: "true",
  };
}

function rodar(comando, args, env) {
  const r =
    process.platform === "win32"
      ? spawnSync("cmd.exe", ["/c", comando, ...args], { cwd: BACK, env, stdio: "inherit" })
      : spawnSync(comando, args, { cwd: BACK, env, stdio: "inherit" });
  if (r.status !== 0) {
    console.error(`✖ Falhou: ${comando} ${args.join(" ")}`);
    process.exit(r.status ?? 1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if ((await ensureMysql()) !== 0) process.exit(1);
  const databaseUrl = process.env.E2E_DATABASE_URL ?? urlDoBancoE2e(lerUrlDev());
  if (new URL(databaseUrl).pathname !== `/${BANCO_E2E}`) {
    console.error(`✖ O banco dos testes de tela precisa se chamar ${BANCO_E2E}.`);
    process.exit(1);
  }
  const env = envE2e(databaseUrl);
  console.log(`→ Preparando o banco ${BANCO_E2E}...`);
  rodar("pnpm", ["exec", "prisma", "migrate", "deploy"], env);
  rodar("pnpm", ["db:seed"], env);
  rodar("pnpm", ["db:seed:exemplo"], env);
  rodar("pnpm", ["build"], env);
  mkdirSync(path.dirname(ARQUIVO_EMAILS_E2E), { recursive: true });
  console.log("→ API dos testes em http://localhost:3334/api");
  const api = spawn("node", ["dist/main.js"], { cwd: BACK, env, stdio: "inherit" });
  for (const sinal of ["SIGINT", "SIGTERM"]) process.on(sinal, () => api.kill(sinal));
  api.on("exit", (code) => process.exit(code ?? 0));
}

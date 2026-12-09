import assert from "node:assert/strict";
import { test } from "node:test";
import { ARQUIVO_EMAILS_E2E, BANCO_E2E, envE2e, urlDoBancoE2e } from "./e2e-api.mjs";

test("troca só o nome do banco, mantendo servidor e credenciais", () => {
  assert.equal(urlDoBancoE2e("mysql://dev:s3gr3d0@127.0.0.1:3306/festival_verao"), `mysql://dev:s3gr3d0@127.0.0.1:3306/${BANCO_E2E}`);
});

test("sem .env, usa o MySQL do docker-compose", () => {
  assert.equal(urlDoBancoE2e(null), `mysql://root:festival_dev@127.0.0.1:3306/${BANCO_E2E}`);
});

test("envs de teste: porta 3334, admin Carla e sem SMTP", () => {
  const env = envE2e("mysql://x");
  assert.equal(env.PORT, "3334");
  assert.equal(env.ADMIN_INITIAL_EMAIL, "carla.menezes@organizacao.exemplo");
  assert.equal(env.SMTP_HOST, "");
  assert.ok(env.USER_JWT_SECRET.length >= 32 && env.ADMIN_JWT_SECRET.length >= 32);
});

test("e-mails dos testes de tela vão para um arquivo, que o Playwright lê", () => {
  const env = envE2e("mysql://x");
  assert.equal(env.MAIL_CAPTURA_ARQUIVO, ARQUIVO_EMAILS_E2E);
  assert.ok(ARQUIVO_EMAILS_E2E.replaceAll("\\", "/").endsWith("apps/backend/storage-e2e/emails.jsonl"));
});

test("API de teste com limite de requisições alto: todos os testes saem do mesmo IP", () => {
  assert.equal(envE2e("mysql://x").THROTTLE_LIMIT, "2000");
  // Cada conta criada nos testes manda o próprio X-Forwarded-For, como pessoas diferentes atrás do nginx.
  assert.equal(envE2e("mysql://x").TRUST_PROXY, "true");
});

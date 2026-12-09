import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { ensureMysql, isPortOpen, MESSAGES } from "./dev-services.mjs";

const collect = () => {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
};

test("MySQL já respondendo: não chama o Docker", async () => {
  const { lines, log } = collect();
  const calls = [];
  const code = await ensureMysql({ isOpen: async () => true, run: (...args) => (calls.push(args), 0), log });
  assert.equal(code, 0);
  assert.deepEqual(calls, []);
  assert.deepEqual(lines, [MESSAGES.already]);
});

test("MySQL parado e Docker disponível: sobe SÓ o mysql, esperando ficar saudável", async () => {
  const { lines, log } = collect();
  const calls = [];
  const code = await ensureMysql({ isOpen: async () => false, run: (cmd, args) => (calls.push([cmd, ...args]), 0), log });
  assert.equal(code, 0);
  assert.deepEqual(calls, [
    ["docker", "--version"],
    ["docker", "compose", "up", "-d", "--wait", "mysql"],
  ]);
  assert.deepEqual(lines, [MESSAGES.starting, MESSAGES.started]);
});

test("sem Docker: falha com a explicação (não finge que subiu)", async () => {
  const { lines, log } = collect();
  const code = await ensureMysql({ isOpen: async () => false, run: () => null, log });
  assert.equal(code, 1);
  assert.deepEqual(lines, [MESSAGES.noDocker]);
});

test("Docker instalado mas o compose falha (Docker Desktop fechado): falha com a explicação", async () => {
  const { lines, log } = collect();
  const run = (_cmd, args) => (args[0] === "--version" ? 0 : 1);
  const code = await ensureMysql({ isOpen: async () => false, run, log });
  assert.equal(code, 1);
  assert.deepEqual(lines, [MESSAGES.starting, MESSAGES.dockerFailed]);
});

test("isPortOpen enxerga uma porta aberta e uma fechada de verdade", async () => {
  const server = net.createServer().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  assert.equal(await isPortOpen(port), true);
  await new Promise((resolve) => server.close(resolve));
  assert.equal(await isPortOpen(port), false);
});

// Migrations pendentes: o `pnpm dev` aplica sozinho (só o que está versionado) em vez de deixar a API quebrar.
import { aplicarMigrationsPendentes, MENSAGENS_MIGRATIONS } from "./dev-services.mjs";

const PENDENTE =
  "10 migrations found in prisma/migrations\nFollowing migration have not yet been applied:\n20261214120000_deve_trocar_senha_admin\n";

test("banco em dia: não aplica nada", async () => {
  const { lines, log } = collect();
  let aplicou = false;
  const code = await aplicarMigrationsPendentes({ status: () => ({ code: 0, saida: "Database schema is up to date!" }), deploy: () => ((aplicou = true), 0), log });
  assert.equal(code, 0);
  assert.equal(aplicou, false);
  assert.deepEqual(lines, [MENSAGENS_MIGRATIONS.emDia]);
});

test("migration pendente: avisa quais são e aplica com migrate deploy", async () => {
  const { lines, log } = collect();
  let aplicou = false;
  const code = await aplicarMigrationsPendentes({ status: () => ({ code: 1, saida: PENDENTE }), deploy: () => ((aplicou = true), 0), log });
  assert.equal(code, 0);
  assert.equal(aplicou, true);
  assert.deepEqual(lines, [MENSAGENS_MIGRATIONS.aplicando(["20261214120000_deve_trocar_senha_admin"]), MENSAGENS_MIGRATIONS.aplicadas]);
});

test("migration pendente que falha ao aplicar: explica o comando e deixa o dev subir", async () => {
  const { lines, log } = collect();
  const code = await aplicarMigrationsPendentes({ status: () => ({ code: 1, saida: PENDENTE }), deploy: () => 1, log });
  assert.equal(code, 0);
  assert.equal(lines.at(-1), MENSAGENS_MIGRATIONS.falhou);
});

test("não deu para conferir (sem banco, sem Prisma): avisa e segue", async () => {
  const { lines, log } = collect();
  let aplicou = false;
  const code = await aplicarMigrationsPendentes({ status: () => ({ code: 1, saida: "Error: P1001: Can't reach database server" }), deploy: () => ((aplicou = true), 0), log });
  assert.equal(code, 0);
  assert.equal(aplicou, false);
  assert.deepEqual(lines, [MENSAGENS_MIGRATIONS.naoConferiu]);
});

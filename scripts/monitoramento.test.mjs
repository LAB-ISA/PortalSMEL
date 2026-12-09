import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERIFICAR_API = path.join(RAIZ, "deploy/monitoramento/verificar-api.example.sh");
const TESTAR_BACKUP = path.join(RAIZ, "deploy/monitoramento/testar-backup.example.sh");
const executar = promisify(execFile);

/** Roda o script sem deixar o erro (exit 1) estourar: devolve o código e as saídas. */
async function rodar(script, env) {
  try {
    const r = await executar("bash", [script], { env: { PATH: process.env.PATH, ...env } });
    return { codigo: 0, saida: r.stdout, erro: r.stderr };
  } catch (e) {
    return { codigo: e.code, saida: e.stdout, erro: e.stderr };
  }
}

// ---------- verificar-api ----------

let servidor;
let statusDaApi = 200;
let url;
before(async () => {
  servidor = createServer((_req, res) => {
    res.statusCode = statusDaApi;
    res.end("{}");
  });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  url = `http://127.0.0.1:${servidor.address().port}/api/health`;
});
after(() => servidor.close());

test("monitor da API: avisa uma vez quando cai (depois de 2 falhas seguidas) e uma vez quando volta", async () => {
  const estado = path.join(mkdtempSync(path.join(tmpdir(), "mon-")), "estado");
  const env = { API_URL: url, ESTADO_ARQUIVO: estado, FALHAS_PARA_ALERTAR: "2" };

  statusDaApi = 200;
  let r = await rodar(VERIFICAR_API, env);
  assert.deepEqual([r.codigo, r.saida, r.erro], [0, "", ""], "API ok: silêncio");
  assert.equal(readFileSync(estado, "utf8").trim(), "ok");

  statusDaApi = 503;
  r = await rodar(VERIFICAR_API, env);
  assert.deepEqual([r.codigo, r.saida, r.erro], [0, "", ""], "uma falha só ainda não avisa (pode ser um soluço)");
  assert.equal(readFileSync(estado, "utf8").trim(), "falhas:1");

  r = await rodar(VERIFICAR_API, env);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /ALERTA: a API não respondeu/);
  assert.match(r.saida, /503/);
  assert.equal(readFileSync(estado, "utf8").trim(), "fora");

  r = await rodar(VERIFICAR_API, env);
  assert.deepEqual([r.codigo, r.saida], [0, ""], "já avisou: não repete a cada 5 minutos");

  statusDaApi = 200;
  r = await rodar(VERIFICAR_API, env);
  assert.equal(r.codigo, 0);
  assert.match(r.saida, /RECUPERADA/);
  assert.equal(readFileSync(estado, "utf8").trim(), "ok");
});

test("monitor da API: uma falha seguida de sucesso zera a contagem (não acumula soluços)", async () => {
  const estado = path.join(mkdtempSync(path.join(tmpdir(), "mon-")), "estado");
  const env = { API_URL: url, ESTADO_ARQUIVO: estado, FALHAS_PARA_ALERTAR: "2" };
  statusDaApi = 503;
  await rodar(VERIFICAR_API, env);
  statusDaApi = 200;
  const r = await rodar(VERIFICAR_API, env);
  assert.deepEqual([r.codigo, r.saida], [0, ""]);
  assert.equal(readFileSync(estado, "utf8").trim(), "ok");
});

test("monitor da API: servidor que nem abre a conexão também conta como fora", async () => {
  const estado = path.join(mkdtempSync(path.join(tmpdir(), "mon-")), "estado");
  const env = { API_URL: "http://127.0.0.1:1/api/health", ESTADO_ARQUIVO: estado, FALHAS_PARA_ALERTAR: "1", TEMPO_LIMITE: "2" };
  const r = await rodar(VERIFICAR_API, env);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /ALERTA/);
});

// ---------- testar-backup ----------

function pastaDeBackup() {
  return mkdtempSync(path.join(tmpdir(), "bkp-"));
}
const sql = (n = 30_000) => gzipSync(Buffer.from(`-- dump\n${"INSERT INTO t VALUES (1);\n".repeat(Math.ceil(n / 27))}`.repeat(1)));
function antigo(arquivo, horas) {
  const t = new Date(Date.now() - horas * 3600_000);
  utimesSync(arquivo, t, t);
}
const base = (dir) => ({ BACKUP_DIR: dir, RESTAURAR: "nao" });

test("teste do backup: dump recente, inteiro e do tamanho esperado passa", async () => {
  const dir = pastaDeBackup();
  writeFileSync(path.join(dir, "db-20270601-030000.sql.gz"), sql(200_000));
  const r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 0, r.erro);
  assert.match(r.saida, /OK: db-20270601-030000\.sql\.gz/);
});

test("teste do backup: sem nenhum dump, dump velho, vazio ou corrompido falha com o motivo", async () => {
  let dir = pastaDeBackup();
  let r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /FALHA: nenhum dump/);

  dir = pastaDeBackup();
  const velho = path.join(dir, "db-20270101-030000.sql.gz");
  writeFileSync(velho, sql(200_000));
  antigo(velho, 80);
  r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /FALHA: .*mais de 36 horas/);

  dir = pastaDeBackup();
  writeFileSync(path.join(dir, "db-20270601-030000.sql.gz"), gzipSync(Buffer.from("x")));
  r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /FALHA: .*pequeno demais/);

  dir = pastaDeBackup();
  writeFileSync(path.join(dir, "db-20270601-030000.sql.gz"), Buffer.alloc(30_000, 7));
  r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /FALHA: .*corrompido/);
});

test("teste do backup: olha só o dump mais novo e confere o arquivo de documentos", async () => {
  const dir = pastaDeBackup();
  const velho = path.join(dir, "db-20270101-030000.sql.gz");
  writeFileSync(velho, Buffer.alloc(30_000, 7)); // corrompido, mas é antigo: não é o que vale
  antigo(velho, 500);
  writeFileSync(path.join(dir, "db-20270601-030000.sql.gz"), sql(200_000));
  writeFileSync(path.join(dir, "documentos-20270601-030000.tar.gz"), Buffer.alloc(100, 1)); // não é um tar.gz
  let r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /FALHA: .*documentos/);

  const pasta = path.join(dir, "docs");
  mkdirSync(pasta);
  writeFileSync(path.join(pasta, "a.pdf"), "x");
  const t = spawnSync("tar", ["-czf", path.join(dir, "documentos-20270601-030000.tar.gz"), "-C", dir, "docs"]);
  assert.equal(t.status, 0);
  r = await rodar(TESTAR_BACKUP, base(dir));
  assert.equal(r.codigo, 0, r.erro);
  assert.match(r.saida, /documentos-20270601-030000\.tar\.gz/);
});

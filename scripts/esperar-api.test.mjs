import { test } from "node:test";
import assert from "node:assert/strict";
import { apiUrlDoEnv, esperarApi, MENSAGENS_ESPERA } from "./esperar-api.mjs";

const URL_API = "http://localhost:3333/api";

/** Relógio falso: `esperar` só avança o tempo, sem dormir de verdade. */
function relogio() {
  let agora = 0;
  return { agora: () => agora, esperar: async (ms) => void (agora += ms) };
}

const coletar = () => {
  const linhas = [];
  return { linhas, log: (l) => linhas.push(l) };
};

test("API já no ar: libera o front na hora", async () => {
  const { linhas, log } = coletar();
  const urls = [];
  const r = await esperarApi({ url: URL_API, verificar: async (u) => (urls.push(u), true), ...relogio(), log });
  assert.equal(r, "pronta");
  assert.deepEqual(urls, [`${URL_API}/health`]);
  assert.deepEqual(linhas, [MENSAGENS_ESPERA.pronta]);
});

test("API subindo: espera até o /health responder e então libera", async () => {
  const { linhas, log } = coletar();
  let tentativas = 0;
  const r = await esperarApi({ url: URL_API, verificar: async () => ++tentativas >= 4, ...relogio(), log, intervaloMs: 500 });
  assert.equal(r, "pronta");
  assert.equal(tentativas, 4);
  assert.deepEqual(linhas, [MENSAGENS_ESPERA.esperando(URL_API), MENSAGENS_ESPERA.pronta]);
});

test("API não sobe dentro do limite: libera o front assim mesmo, avisando (não trava o dev)", async () => {
  const { linhas, log } = coletar();
  const r = await esperarApi({ url: URL_API, verificar: async () => false, ...relogio(), log, limiteMs: 3000, intervaloMs: 500 });
  assert.equal(r, "desistiu");
  assert.deepEqual(linhas, [MENSAGENS_ESPERA.esperando(URL_API), MENSAGENS_ESPERA.desistiu(3)]);
});

test("API fora desta máquina: não espera (não é o back do pnpm dev)", async () => {
  const { linhas, log } = coletar();
  let chamou = false;
  const r = await esperarApi({ url: "https://api.exemplo.gov.br/api", verificar: async () => (chamou = true), ...relogio(), log });
  assert.equal(r, "remota");
  assert.equal(chamou, false);
  assert.deepEqual(linhas, []);
});

test("lê o API_URL do ambiente primeiro, depois do .env.local; sem nada, usa o padrão", () => {
  assert.equal(apiUrlDoEnv({ API_URL: "http://127.0.0.1:4000/api" }, 'API_URL="http://localhost:3333/api"'), "http://127.0.0.1:4000/api");
  assert.equal(apiUrlDoEnv({}, '# comentário\nAPI_URL="http://localhost:3333/api"\nSITE_URL=x'), "http://localhost:3333/api");
  assert.equal(apiUrlDoEnv({}, "API_URL=http://localhost:3333/api/\n"), "http://localhost:3333/api");
  assert.equal(apiUrlDoEnv({}, null), "http://localhost:3333/api");
});

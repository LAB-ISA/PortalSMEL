// No `pnpm dev`, o turbo sobe a API e o Next juntos, e o Next fica pronto antes. Uma aba aberta que recarrega nesse
// meio-tempo renderiza sem a API ("Não foi possível falar com o servidor" e "Switched to client rendering").
// Este script segura o `next dev` até o GET /health da API responder 200. Se a API não subir dentro do limite, libera
// assim mesmo, com um aviso, para não travar quem roda só o front. Só serve para desenvolvimento local.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const API_PADRAO = "http://localhost:3333/api";
const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const MENSAGENS_ESPERA = {
  esperando: (url) => `→ Esperando a API responder em ${url}/health antes de subir o front...`,
  pronta: "✔ API no ar. Subindo o front.",
  desistiu: (segundos) =>
    `⚠ A API não respondeu em ${segundos} s. Subindo o front assim mesmo; as páginas que leem a API vão dar erro até ela subir.`,
};

/** API_URL do ambiente; senão, do texto do .env.local; senão, o padrão. Sem a barra do fim. */
export function apiUrlDoEnv(env, envLocal) {
  let url = env.API_URL;
  if (!url && envLocal) {
    const linha = /^\s*API_URL\s*=\s*(.*)$/m.exec(envLocal);
    if (linha) url = linha[1].trim().replace(/^["']|["']$/g, "");
  }
  return (url || API_PADRAO).replace(/\/+$/, "");
}

/** true se o GET responde 2xx dentro de 2 s. */
export async function verificarPadrao(url) {
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return resposta.ok;
  } catch {
    return false;
  }
}

/**
 * Espera a API desta máquina ficar pronta. Devolve "pronta", "desistiu" (passou do limite) ou "remota" (API_URL
 * aponta para outro servidor: não é o back do `pnpm dev`, não espera).
 */
export async function esperarApi({
  url,
  verificar = verificarPadrao,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
  agora = Date.now,
  log = console.log,
  limiteMs = 90_000,
  intervaloMs = 1_000,
}) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return "remota";
  }
  if (!HOSTS_LOCAIS.has(host)) return "remota";

  const saude = `${url}/health`;
  if (await verificar(saude)) {
    log(MENSAGENS_ESPERA.pronta);
    return "pronta";
  }
  log(MENSAGENS_ESPERA.esperando(url));
  const inicio = agora();
  while (agora() - inicio < limiteMs) {
    await esperar(intervaloMs);
    if (await verificar(saude)) {
      log(MENSAGENS_ESPERA.pronta);
      return "pronta";
    }
  }
  log(MENSAGENS_ESPERA.desistiu(Math.round(limiteMs / 1000)));
  return "desistiu";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Roda de dentro de apps/web (script `dev` do pacote): o .env.local fica ali.
  let envLocal = null;
  try {
    envLocal = readFileSync(".env.local", "utf8");
  } catch {
    // sem .env.local: usa o padrão
  }
  await esperarApi({ url: apiUrlDoEnv(process.env, envLocal) });
  process.exit(0);
}

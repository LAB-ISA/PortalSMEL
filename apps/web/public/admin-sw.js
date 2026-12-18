/*
 * Serviço do painel (escopo /admin/): guarda as telas do Controle de Partidas para abrirem sem sinal e os arquivos do
 * site que elas usam. Só guarda páginas do controle; as telas de dados do painel nunca ficam no aparelho. Os toques
 * em si não passam por aqui: ficam numa fila no aparelho (src/lib/filaOffline.ts) e saem pelo próprio site.
 */
const VERSAO = "v1";
const PAGINAS = `smel-paginas-${VERSAO}`;
const ESTATICO = `smel-estatico-${VERSAO}`;
// Em desenvolvimento os arquivos mudam a cada salvamento: lá a rede vem primeiro.
const LOCAL = ["localhost", "127.0.0.1"].includes(self.location.hostname);
const MAX_ESTATICO = 400;

const ehControle = (u) =>
  /^\/admin\/eventos\/[^/]+\/chaveamento\/partidas\/?$/.test(u.pathname) ||
  /^\/admin\/eventos\/[^/]+\/chaveamento\/[0-9a-f-]{36}\/partidas\/[a-z0-9-]+\/?$/i.test(u.pathname);
const ehEstatico = (u) => /^\/(_next\/static|_next\/image|fonts|marca|icones)\//.test(u.pathname) || /\.(?:png|svg|ico|woff2?)$/.test(u.pathname);
const chaveDe = (u) => new Request(u.origin + u.pathname + u.search);

const SEM_INTERNET = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title>
<body style="font-family:system-ui,sans-serif;padding:24px;max-width:32rem;margin:auto;color:#0f2f57"><h1>Sem internet</h1>
<p>Esta tela ainda não está guardada neste aparelho. Para usar o Controle de Partidas sem sinal, abra-o uma vez com internet antes do evento.</p>
<p><a href="">Tentar de novo</a></p></body></html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome.startsWith("smel-") && nome !== PAGINAS && nome !== ESTATICO) await caches.delete(nome);
      await self.clients.claim();
    })(),
  );
});

// Ao sair da conta, as páginas guardadas somem do aparelho.
self.addEventListener("message", (e) => {
  if (e.data && e.data.tipo === "limpar") e.waitUntil(caches.delete(PAGINAS));
});

function comTempo(promessa, ms) {
  return new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error("demorou")), ms);
    promessa.then(
      (v) => (clearTimeout(t), ok(v)),
      (erro) => (clearTimeout(t), falha(erro)),
    );
  });
}

/** Rede primeiro (com limite, para sinal fraco); sem rede, a cópia guardada. Só guarda resposta de página de verdade. */
async function paginaDoControle(req, url) {
  const cache = await caches.open(PAGINAS);
  try {
    const r = await comTempo(fetch(req), 6000);
    if (r.ok && !r.redirected && (r.headers.get("content-type") || "").includes("text/html")) await cache.put(chaveDe(url), r.clone());
    return r;
  } catch (erro) {
    const guardada = await cache.match(chaveDe(url), { ignoreVary: true });
    if (guardada) return guardada;
    throw erro;
  }
}

async function estatico(req) {
  const cache = await caches.open(ESTATICO);
  if (!LOCAL) {
    const guardado = await cache.match(req);
    if (guardado) return guardado;
  }
  try {
    const r = await fetch(req);
    if (r.ok) {
      await cache.put(req, r.clone());
      const chaves = await cache.keys();
      for (const velha of chaves.slice(0, Math.max(0, chaves.length - MAX_ESTATICO))) await cache.delete(velha);
    }
    return r;
  } catch (erro) {
    const guardado = await cache.match(req);
    if (guardado) return guardado;
    throw erro;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Abrir uma tela do painel (ou o aviso do site pedindo para guardar uma tela do controle).
  if ((req.mode === "navigate" && url.pathname.startsWith("/admin/")) || (ehControle(url) && req.headers.get("X-Smel-Offline"))) {
    if (!ehControle(url)) {
      e.respondWith(fetch(req).catch(() => new Response(SEM_INTERNET, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
      return;
    }
    e.respondWith(paginaDoControle(req, url).catch(() => new Response(SEM_INTERNET, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
    return;
  }
  if (ehEstatico(url)) e.respondWith(estatico(req));
});

import { nomeArquivoPublicoValido } from "@/lib/arquivos-publicos";

const REPASSAR = ["content-type", "cache-control", "x-content-type-options"] as const;

/**
 * Fotos públicas (capas, eventos, projetos, notícias). O navegador pede ao Next, que repassa para a API. Assim a
 * foto funciona igual em dev, no e2e e em produção (onde o nginx pode servir a pasta direto neste mesmo caminho).
 * Nome fora do padrão `<uuid>.webp` responde 404 sem chamar a API.
 */
export async function GET(_req: Request, ctx: RouteContext<"/arquivos/publicos/[nome]">) {
  const { nome } = await ctx.params;
  if (!nomeArquivoPublicoValido(nome)) return new Response("Arquivo não encontrado.", { status: 404 });

  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("API_URL não configurada.", { status: 500 });

  let resposta: Response;
  try {
    resposta = await fetch(`${base}/publico/arquivos/${nome}`, { cache: "no-store" });
  } catch {
    return new Response("Não foi possível falar com o servidor. Tente de novo em instantes.", { status: 503 });
  }
  if (!resposta.ok) {
    return new Response("Arquivo não encontrado.", {
      status: resposta.status === 404 || resposta.status === 400 ? 404 : resposta.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const headers = new Headers();
  for (const h of REPASSAR) {
    const v = resposta.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(resposta.body, { status: 200, headers });
}

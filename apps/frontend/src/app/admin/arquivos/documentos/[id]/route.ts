import { ipDoVisitante } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";

const REPASSAR = ["content-type", "content-disposition", "x-content-type-options"] as const;

export async function GET(
  _req: Request,
  ctx: RouteContext<"/admin/arquivos/documentos/[id]">,
) {
  const token = await lerToken("admin");
  if (!token) return new Response("Sessão administrativa necessária.", { status: 401 });

  const { id } = await ctx.params;
  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("API_URL não configurada.", { status: 500 });

  const ip = await ipDoVisitante();
  let resposta: Response;
  try {
    resposta = await fetch(`${base}/admin/documentos-pessoa/${encodeURIComponent(id)}/arquivo`, {
      headers: { Authorization: `Bearer ${token}`, ...(ip ? { "X-Forwarded-For": ip } : {}) },
      cache: "no-store",
    });
  } catch {
    return new Response("Não foi possível falar com o servidor.", { status: 503 });
  }

  if (!resposta.ok) {
    const mensagem = resposta.status === 404 || resposta.status === 400 ? "Arquivo não encontrado." : "Não foi possível abrir o arquivo.";
    return new Response(mensagem, {
      status: resposta.status === 400 ? 404 : resposta.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const h of REPASSAR) {
    const v = resposta.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(resposta.body, { status: 200, headers });
}

import { ipDoVisitante } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";

const REPASSAR = ["content-type", "content-disposition", "x-content-type-options"] as const;

/**
 * Abre um documento do perfil de quem está logado. O navegador não fala com a API direto (o token fica no cookie
 * httpOnly): esta rota repassa o pedido com o token e devolve o arquivo em stream. Quem decide se o documento é da
 * pessoa é a API (documento de outra conta dá 404).
 */
export async function GET(_req: Request, ctx: RouteContext<"/arquivos/documentos/[id]">) {
  const token = await lerToken("usuario");
  if (!token) return new Response("Entre na sua conta para ver este arquivo.", { status: 401 });

  const { id } = await ctx.params;
  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("API_URL não configurada.", { status: 500 });

  const ip = await ipDoVisitante();
  let resposta: Response;
  try {
    resposta = await fetch(`${base}/users/me/documentos/${encodeURIComponent(id)}/arquivo`, {
      headers: { Authorization: `Bearer ${token}`, ...(ip ? { "X-Forwarded-For": ip } : {}) },
      cache: "no-store",
    });
  } catch {
    return new Response("Não foi possível falar com o servidor. Tente de novo em instantes.", { status: 503 });
  }

  if (!resposta.ok) {
    const mensagem = resposta.status === 404 || resposta.status === 400 ? "Arquivo não encontrado." : "Não foi possível abrir o arquivo.";
    return new Response(mensagem, { status: resposta.status === 400 ? 404 : resposta.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const h of REPASSAR) {
    const v = resposta.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(resposta.body, { status: 200, headers });
}

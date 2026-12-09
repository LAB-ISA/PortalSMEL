import "server-only";
import { ipDoVisitante } from "./cliente";
import { lerToken } from "./sessao";

const REPASSAR = ["content-type", "content-disposition", "x-content-type-options"] as const;

/**
 * Baixa um arquivo da API com o token do painel (cookie httpOnly) e devolve em stream, com o nome que a API deu.
 * Usado pelas exportações em CSV.
 */
export async function repassarArquivoAdmin(caminhoApi: string, naoEncontrado: string): Promise<Response> {
  const token = await lerToken("admin");
  if (!token) return new Response("Sessão administrativa necessária.", { status: 401 });

  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("API_URL não configurada.", { status: 500 });

  const ip = await ipDoVisitante();
  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminhoApi}`, {
      headers: { Authorization: `Bearer ${token}`, ...(ip ? { "X-Forwarded-For": ip } : {}) },
      cache: "no-store",
    });
  } catch {
    return new Response("Não foi possível falar com o servidor.", { status: 503 });
  }

  if (!resposta.ok) {
    const mensagem = resposta.status === 404 || resposta.status === 400 ? naoEncontrado : "Não foi possível gerar o arquivo.";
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

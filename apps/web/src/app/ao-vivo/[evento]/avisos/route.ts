/**
 * Aviso em tempo real do placar (SSE), repassado da API. No servidor, o nginx manda este caminho direto para a API
 * (infra/nginx.festival.example.conf), sem passar por aqui; esta rota atende o desenvolvimento e instalações sem a regra.
 */
export async function GET(req: Request, { params }: { params: Promise<{ evento: string }> }) {
  const { evento } = await params;
  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base || !/^[a-z0-9-]{1,120}$/.test(evento)) return new Response(null, { status: 404 });
  try {
    const r = await fetch(`${base}/eventos/${encodeURIComponent(evento)}/ao-vivo/avisos`, {
      headers: { Accept: "text/event-stream" },
      cache: "no-store",
      signal: req.signal,
    });
    if (!r.ok || !r.body) return new Response(null, { status: 503 });
    return new Response(r.body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

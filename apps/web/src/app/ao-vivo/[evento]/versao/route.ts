import type { VersaoAoVivo } from "@festival-de-verao/shared-types";
import { api } from "@/lib/api/cliente";

/**
 * Versão do placar ao vivo do evento: a página pública pergunta isto a cada 10 s e só se remonta quando muda. A API
 * responde do cache curto, então milhares de perguntas não chegam ao banco.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ evento: string }> }) {
  const { evento } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(evento)) return Response.json({ erro: "Evento inválido." }, { status: 404 });
  try {
    const r = await api<VersaoAoVivo>(`/eventos/${encodeURIComponent(evento)}/ao-vivo/versao`);
    return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ erro: "Sem placar ao vivo agora." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

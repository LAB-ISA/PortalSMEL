import type { AoVivoEvento } from "@festival-de-verao/shared-types";
import { api } from "@/lib/api/cliente";

/** Placar ao vivo do evento para a página se atualizar sem recarregar. A API responde do cache curto. */
export async function GET(_req: Request, { params }: { params: Promise<{ evento: string }> }) {
  const { evento } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(evento)) return Response.json({ erro: "Evento inválido." }, { status: 404 });
  try {
    const r = await api<AoVivoEvento>(`/eventos/${encodeURIComponent(evento)}/ao-vivo`);
    return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ erro: "Sem placar ao vivo agora." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

import "server-only";
import type { AoVivoEvento, MinhaChave } from "@festival-de-verao/shared-types";
import { api, ErroApi } from "./cliente";

/**
 * Placar ao vivo do evento. Sem cache: a página precisa mostrar o placar que acabou de ser lançado. Se a API falhar, a
 * página segue sem o bloco (ele é um extra, não pode derrubar a página do evento).
 */
export async function buscarAoVivo(eventoSlug: string): Promise<AoVivoEvento | null> {
  try {
    return await api<AoVivoEvento>(`/eventos/${encodeURIComponent(eventoSlug)}/ao-vivo`);
  } catch {
    return null;
  }
}

/** Chave do atleta nesta inscrição; null quando não dá para saber (o cartão simplesmente não aparece). */
export async function buscarMinhaChave(token: string, inscricaoId: string): Promise<MinhaChave | null> {
  try {
    return await api<MinhaChave>(`/inscricoes/minhas/${encodeURIComponent(inscricaoId)}/chave`, { token });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return null;
    return null;
  }
}

import "server-only";
import type { AutorizacaoResumo, ConviteResumo, InscricaoDetalhe, InscricaoResumo } from "@festival-de-verao/shared-types";
import { api, ErroApi } from "./cliente";

/** Leituras de inscrição no servidor do Next. Sem cache: cada pessoa vê as suas. */

export function listarMinhasInscricoes(token: string): Promise<InscricaoResumo[]> {
  return api<InscricaoResumo[]>("/inscricoes/minhas", { token });
}

/** null quando não existe ou não é de quem pediu (a API responde 404 nos dois casos). */
export async function buscarMinhaInscricao(token: string, id: string): Promise<InscricaoDetalhe | null> {
  try {
    return await api<InscricaoDetalhe>(`/inscricoes/minhas/${encodeURIComponent(id)}`, { token });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return null;
    throw e;
  }
}

export type Indisponivel = { indisponivel: string };

async function porLink<T>(caminho: `/${string}`): Promise<T | Indisponivel> {
  try {
    return await api<T>(caminho);
  } catch (e) {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 410)) return { indisponivel: e.message };
    throw e;
  }
}

/** Link da equipe (público): quem convidou, a prova e quantas vagas sobram. */
export function buscarConvite(token: string): Promise<ConviteResumo | Indisponivel> {
  return porLink<ConviteResumo>(`/convites/${encodeURIComponent(token)}`);
}

/** Link de autorização do responsável legal de um menor (público). */
export function buscarAutorizacao(token: string): Promise<AutorizacaoResumo | Indisponivel> {
  return porLink<AutorizacaoResumo>(`/autorizacoes/${encodeURIComponent(token)}`);
}

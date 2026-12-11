import "server-only";
import type { ChaveamentoAdmin, ResumoChaveamento } from "@festival-de-verao/shared-types";
import { api } from "./cliente";

export function listarChaveamentos(token: string, eventoSlug: string): Promise<ResumoChaveamento[]> {
  return api<ResumoChaveamento[]>(`/admin/chaveamentos?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

/** Chaveamento da categoria (a API já põe em dia com o check-in). */
export function buscarChaveamento(token: string, categoriaId: string): Promise<ChaveamentoAdmin> {
  return api<ChaveamentoAdmin>(`/admin/categorias/${encodeURIComponent(categoriaId)}/chaveamento`, { token });
}

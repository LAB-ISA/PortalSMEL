import "server-only";
import type { PaginaHistoricoAdmin } from "@festival-de-verao/shared-types";
import { paramsHistorico, type FiltrosHistorico } from "../historico";
import { api } from "./cliente";

/** Histórico de ações do painel (só ADMIN). Sem cache: é para ver o que acabou de acontecer. */
export function listarHistorico(token: string, filtros: FiltrosHistorico): Promise<PaginaHistoricoAdmin> {
  return api<PaginaHistoricoAdmin>(`/admin/historico${paramsHistorico(filtros, "api")}`, { token });
}

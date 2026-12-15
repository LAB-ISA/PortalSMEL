import "server-only";
import type { ParticipacaoHistorico } from "@festival-de-verao/shared-types";
import { api } from "./cliente";

/** Histórico do atleta (Minha conta › Meu histórico). Sem cache: cada pessoa vê o seu. */
export function listarMeuHistorico(token: string): Promise<ParticipacaoHistorico[]> {
  return api<ParticipacaoHistorico[]>("/users/me/historico", { token });
}

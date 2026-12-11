import "server-only";
import type { ChecklistEstrutura } from "@festival-de-verao/shared-types";
import { api } from "./cliente";

export function buscarEstrutura(token: string, eventoSlug: string): Promise<ChecklistEstrutura> {
  return api<ChecklistEstrutura>(`/admin/eventos/${encodeURIComponent(eventoSlug)}/estrutura`, { token });
}

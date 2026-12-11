import "server-only";
import type { NotificacoesDaConta } from "@festival-de-verao/shared-types";
import { api } from "./cliente";

/** Central de notificações de quem está logado (prova, documentos, vagas, inscrições e avisos). */
export function buscarNotificacoes(token: string): Promise<NotificacoesDaConta> {
  return api<NotificacoesDaConta>("/users/me/notificacoes", { token });
}

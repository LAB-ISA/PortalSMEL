"use server";

import { revalidatePath } from "next/cache";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";

/** "Marcar todas como lidas": zera o número do sino em todas as páginas. */
export async function marcarNotificacoesLidas(): Promise<void> {
  const token = await lerToken("usuario");
  if (!token) return;
  try {
    await api("/users/me/notificacoes/lidas", { metodo: "POST", token });
  } catch (e) {
    // Sessão vencida: o sino some na próxima página; outro erro sobe.
    if (!(e instanceof ErroApi && e.status === 401)) throw e;
  }
  revalidatePath("/", "layout");
}

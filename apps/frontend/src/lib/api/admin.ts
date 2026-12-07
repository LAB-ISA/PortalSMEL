import "server-only";
import type { AdminLogado } from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { urlSessaoExpirada } from "@/lib/rota-protegida";
import { api, ErroApi } from "./cliente";
import { lerToken } from "./sessao";

/** Pessoa da organização logada, ou null sem sessão ou com sessão vencida. */
export async function adminAtual(): Promise<AdminLogado | null> {
  const token = await lerToken("admin");
  if (!token) return null;
  try {
    return await api<AdminLogado>("/admin/auth/me", { token });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) return null;
    throw e;
  }
}

export async function exigirAdmin(): Promise<{ admin: AdminLogado; token: string }> {
  const admin = await adminAtual();
  const token = await lerToken("admin");
  if (!admin || !token) redirect(urlSessaoExpirada("admin", null));
  return { admin, token };
}

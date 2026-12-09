import "server-only";
import type { AdminLogado } from "@festival-de-verao/shared-types";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CABECALHO_CAMINHO, CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";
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
  if (!admin || !token) redirect(urlSessaoExpirada("admin", (await headers()).get(CABECALHO_CAMINHO)));
  // Senha provisória: antes de qualquer tela do painel, a troca (a API também recusa o resto até lá).
  if (admin.deveTrocarSenha) redirect(CAMINHO_TROCAR_SENHA);
  return { admin, token };
}

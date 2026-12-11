import "server-only";
import type { Dependente, DocumentosDoPerfil, PerfilUsuario } from "@festival-de-verao/shared-types";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CABECALHO_CAMINHO, urlSessaoExpirada } from "@/lib/rota-protegida";
import { api, ErroApi } from "./cliente";
import { lerToken } from "./sessao";

/** Pessoa logada, ou null sem sessão ou com sessão vencida (a API responde 401). */
export async function usuarioAtual(): Promise<PerfilUsuario | null> {
  const token = await lerToken("usuario");
  if (!token) return null;
  try {
    return await api<PerfilUsuario>("/users/me", { token });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) return null;
    throw e;
  }
}

/** Para páginas da conta: sem pessoa logada (ou com sessão vencida), apaga o cookie e manda para /entrar. */
export async function exigirUsuario(): Promise<{ perfil: PerfilUsuario; token: string }> {
  const perfil = await usuarioAtual();
  const token = await lerToken("usuario");
  if (!perfil || !token) redirect(urlSessaoExpirada("usuario", (await headers()).get(CABECALHO_CAMINHO)));
  return { perfil, token };
}

export function buscarDependentes(token: string): Promise<Dependente[]> {
  return api<Dependente[]>("/users/me/dependentes", { token });
}

export function buscarDocumentos(token: string): Promise<DocumentosDoPerfil> {
  return api<DocumentosDoPerfil>("/users/me/documentos", { token });
}

"use server";

import type { AuthAdminResposta } from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { gravarSessao, limparSessao } from "@/lib/api/sessao";
import type { EstadoFormulario } from "@/lib/formulario";

export async function entrarAdmin(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha.", email };

  let resposta: AuthAdminResposta;
  try {
    resposta = await api<AuthAdminResposta>("/admin/auth/login", { metodo: "POST", corpo: { email, senha } });
  } catch (e) {
    if (e instanceof ErroApi) return { erro: e.message, email };
    throw e;
  }
  await gravarSessao("admin", resposta.accessToken);
  redirect("/admin");
}

export async function sairAdmin(): Promise<void> {
  await limparSessao("admin");
  redirect("/admin/login");
}

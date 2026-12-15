"use server";

import type { AuthAdminResposta } from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { gravarSessao, lerToken, limparAparelho, limparSessao } from "@/lib/api/sessao";
import type { EstadoFormulario } from "@/lib/formulario";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";
import { validarTrocaDeSenha } from "@/lib/senha";

/** Encerra esta sessão do painel na API (o token deixa de valer) e apaga o cookie. */
export async function sairAdmin(): Promise<void> {
  const token = await lerToken("admin");
  if (token) {
    try {
      await api<void>("/admin/auth/sair", { metodo: "POST", token });
    } catch {
      // Sessão vencida ou API fora do ar: a pessoa sai do mesmo jeito.
    }
  }
  await limparSessao("admin");
  redirect("/entrar");
}

/** Encerra o painel em todos os aparelhos: a API invalida todos os tokens desta pessoa, inclusive este. */
export async function sairDeTodosAdmin(): Promise<void> {
  const token = await lerToken("admin");
  if (token) {
    try {
      await api<void>("/admin/auth/sair-de-todos", { metodo: "POST", token });
    } catch (e) {
      if (!(e instanceof ErroApi && e.status === 401)) throw e;
    }
  }
  await limparSessao("admin");
  // O aparelho lembrado já não vale na API (foi criado antes de "sair de todos"); apaga o cookie também.
  await limparAparelho();
  redirect("/entrar");
}

/**
 * A pessoa do painel troca a própria senha (obrigatório depois de uma senha provisória). A API devolve um token novo,
 * porque a troca encerra as sessões abertas com a senha antiga.
 */
export async function trocarSenhaAdmin(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const atual = String(form.get("senhaAtual") ?? "");
  const nova = String(form.get("novaSenha") ?? "");
  const confirmacao = String(form.get("confirmacao") ?? "");
  const erros = validarTrocaDeSenha({ atual, nova, confirmacao });
  if (Object.keys(erros).length > 0) return { erros };
  const token = await lerToken("admin");
  if (!token) redirect(urlSessaoExpirada("admin", CAMINHO_TROCAR_SENHA));
  try {
    const r = await api<AuthAdminResposta>("/admin/auth/senha", { metodo: "PATCH", token, corpo: { senhaAtual: atual, novaSenha: nova } });
    await gravarSessao("admin", r.accessToken);
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.status === 401) redirect(urlSessaoExpirada("admin", CAMINHO_TROCAR_SENHA));
      return { erro: e.message };
    }
    throw e;
  }
  redirect("/admin?senha=trocada");
}

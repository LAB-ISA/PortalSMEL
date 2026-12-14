"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { confirmouExclusao, PALAVRA_EXCLUSAO } from "@/lib/atendimento";
import type { EstadoFormulario } from "@/lib/formulario";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";

/**
 * Atendimento no painel: o que a administração geral faz por quem procura a Secretaria. A API confere o papel (só
 * ADMIN) e registra cada ação no histórico.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function enviar(caminho: `/${string}`, corpo?: Record<string, unknown>): Promise<EstadoFormulario> {
  const token = await lerToken("admin");
  if (!token) redirect(urlSessaoExpirada("admin", null));
  try {
    const r = await api<{ message: string }>(caminho, { metodo: "POST", token, corpo });
    refresh();
    return { ok: true, mensagem: r.message };
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.status === 401) redirect(urlSessaoExpirada("admin", null));
      if (e.status === 403 && e.codigo === "TROCAR_SENHA") redirect(CAMINHO_TROCAR_SENHA);
      return { erro: e.message };
    }
    throw e;
  }
}

function idDaPessoa(form: FormData): string | null {
  const id = String(form.get("id") ?? "");
  return UUID.test(id) ? id : null;
}

export async function reenviarConfirmacaoAtendimento(_e: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idDaPessoa(form);
  if (!id) return { erro: "Conta inválida." };
  return enviar(`/admin/atendimento/pessoas/${id}/reenviar-confirmacao`);
}

export async function desbloquearLoginAtendimento(_e: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idDaPessoa(form);
  if (!id) return { erro: "Conta inválida." };
  return enviar(`/admin/atendimento/pessoas/${id}/desbloquear`);
}

export async function excluirContaAtendimento(_e: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idDaPessoa(form);
  if (!id) return { erro: "Conta inválida." };
  if (!confirmouExclusao(String(form.get("confirmacao") ?? ""))) {
    return { erros: { confirmacao: `Digite ${PALAVRA_EXCLUSAO} para confirmar.` } };
  }
  return enviar(`/admin/atendimento/pessoas/${id}/excluir`, { confirmar: true });
}

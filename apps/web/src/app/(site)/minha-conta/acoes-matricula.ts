"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { formatarMb } from "@/lib/documentos";
import type { EstadoFormulario } from "@/lib/formulario";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();
const seg = encodeURIComponent;

/** O que a página da matrícula pode pedir. A API confere se a pessoa pode (dona da matrícula, situação certa). */
const OPERACOES: Record<string, { caminho: (id: string) => `/${string}`; mensagem: string }> = {
  cancelar: { caminho: (id) => `/matriculas/${seg(id)}/cancelar`, mensagem: "Matrícula cancelada." },
  "confirmar-vaga": { caminho: (id) => `/matriculas/${seg(id)}/confirmar-vaga`, mensagem: "Vaga confirmada!" },
};

const pagina = (id: string) => `/minha-conta/matriculas/${seg(id)}`;

async function token(id: string): Promise<string> {
  const t = await lerToken("usuario");
  if (!t) redirect(urlSessaoExpirada("usuario", pagina(id)));
  return t;
}

function mensagemDeErro(e: unknown, id: string): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect(urlSessaoExpirada("usuario", pagina(id)));
    return e.message;
  }
  throw e;
}

export async function acaoMatricula(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const nome = texto(dados, "acao");
  const op = Object.hasOwn(OPERACOES, nome) ? OPERACOES[nome] : undefined;
  if (!op) return { erro: "Ação inválida." };
  const id = texto(dados, "id");
  try {
    await api(op.caminho(id), { metodo: "POST", token: await token(id), corpo: {} });
  } catch (e) {
    return { erro: mensagemDeErro(e, id) };
  }
  updateTag("projetos");
  refresh();
  return { ok: true, mensagem: op.mensagem };
}

export async function enviarDocumentoMatricula(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const id = texto(dados, "id");
  const tipoSlug = texto(dados, "tipoSlug");
  const limite = Number(dados.get("limiteBytes"));
  const arquivo = dados.get("arquivo");
  if (!/^[a-z0-9-]+$/.test(tipoSlug)) return { erro: "Tipo de documento inválido." };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo para enviar." };
  if (Number.isFinite(limite) && limite > 0 && arquivo.size > limite) {
    return { erro: `O arquivo passa do limite de ${formatarMb(limite)}. Envie um arquivo menor.` };
  }
  const corpo = new FormData();
  corpo.set("arquivo", arquivo, arquivo.name);
  try {
    await api(`/matriculas/${seg(id)}/documentos/${tipoSlug}`, { metodo: "PUT", token: await token(id), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e, id) };
  }
  refresh();
  return { ok: true, mensagem: "Documento enviado. A análise leva até 2 dias úteis." };
}

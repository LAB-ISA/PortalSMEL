"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { formatarMb } from "@/lib/documentos";
import type { EstadoFormulario } from "@/lib/formulario";
import { montarIntegrante, type AtletaRascunho } from "@/lib/inscricao";
import { lerAvaliacao } from "@/lib/satisfacao";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();
const seg = encodeURIComponent;

type Operacao = {
  caminho: (id: string, integranteId: string) => `/${string}`;
  metodo: "POST" | "DELETE";
  mensagem: string;
  vagas?: boolean;
  redirecionar?: string;
};

/** O que a página da inscrição pode pedir. A API confere se a pessoa pode (dona da inscrição, situação certa). */
const OPERACOES: Record<string, Operacao> = {
  "novo-link": { caminho: (id) => `/inscricoes/${seg(id)}/convite`, metodo: "POST", mensagem: "Link novo gerado. O anterior parou de valer." },
  remover: { caminho: (id, g) => `/inscricoes/${seg(id)}/integrantes/${seg(g)}`, metodo: "DELETE", mensagem: "Atleta removido da inscrição." },
  reenviar: { caminho: (id, g) => `/inscricoes/${seg(id)}/integrantes/${seg(g)}/reenviar`, metodo: "POST", mensagem: "Reenviamos o e-mail de autorização." },
  cancelar: { caminho: (id) => `/inscricoes/${seg(id)}/cancelar`, metodo: "POST", mensagem: "Inscrição cancelada.", vagas: true },
  sair: { caminho: (id) => `/inscricoes/${seg(id)}/sair`, metodo: "POST", mensagem: "Você saiu da inscrição.", redirecionar: "/minha-conta/inscricoes" },
  "confirmar-vaga": { caminho: (id) => `/inscricoes/${seg(id)}/confirmar-vaga`, metodo: "POST", mensagem: "Vaga confirmada!", vagas: true },
};

async function token(id: string): Promise<string> {
  const t = await lerToken("usuario");
  if (!t) redirect(urlSessaoExpirada("usuario", `/minha-conta/inscricoes/${seg(id)}`));
  return t;
}

function mensagemDeErro(e: unknown, id: string): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect(urlSessaoExpirada("usuario", `/minha-conta/inscricoes/${seg(id)}`));
    return e.message;
  }
  throw e;
}

export async function acaoInscricao(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const op = Object.hasOwn(OPERACOES, texto(dados, "acao")) ? OPERACOES[texto(dados, "acao")] : undefined;
  if (!op) return { erro: "Ação inválida." };
  const id = texto(dados, "id");
  try {
    await api(op.caminho(id, texto(dados, "integranteId")), { metodo: op.metodo, token: await token(id) });
  } catch (e) {
    return { erro: mensagemDeErro(e, id) };
  }
  if (op.redirecionar) redirect(op.redirecionar);
  if (op.vagas) updateTag("eventos");
  refresh();
  return { ok: true, mensagem: op.mensagem };
}

export async function enviarDocumentoIntegrante(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const id = texto(dados, "id");
  const integranteId = texto(dados, "integranteId");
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
    await api(`/inscricoes/${seg(id)}/integrantes/${seg(integranteId)}/documentos/${tipoSlug}`, { metodo: "PUT", token: await token(id), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e, id) };
  }
  refresh();
  return { ok: true, mensagem: "Documento enviado. A análise leva até 2 dias úteis." };
}

/** Inclui um dependente ou um menor (para completar a equipe ou trocar quem saiu). */
export async function incluirAtleta(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const id = texto(dados, "id");
  const camiseta = texto(dados, "camiseta");
  const atleta: AtletaRascunho =
    texto(dados, "tipo") === "dependente"
      ? { tipo: "dependente", dependenteId: texto(dados, "dependenteId"), camiseta }
      : {
          tipo: "menor",
          nome: texto(dados, "nome"),
          nascimento: texto(dados, "nascimento"),
          cpf: texto(dados, "cpf"),
          responsavelEmail: texto(dados, "responsavelEmail"),
          responsavelNome: texto(dados, "responsavelNome"),
          camiseta,
        };
  const valores = Object.fromEntries(Object.entries(atleta).map(([k, v]) => [k, String(v)]));
  const montado = montarIntegrante(atleta);
  if ("erro" in montado) return { erro: montado.erro, valores };
  try {
    await api(`/inscricoes/${seg(id)}/integrantes`, { metodo: "POST", token: await token(id), corpo: montado.integrante });
  } catch (e) {
    return { erro: mensagemDeErro(e, id), valores };
  }
  refresh();
  return { ok: true, mensagem: atleta.tipo === "menor" ? "Atleta incluído. Mandamos o pedido de autorização ao responsável." : "Atleta incluído." };
}

/** Pesquisa de satisfação (responsável, depois da prova com presença marcada). A API confere tudo. */
export async function avaliarInscricao(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const id = texto(dados, "id");
  const lido = lerAvaliacao({ nota: texto(dados, "nota"), comentario: texto(dados, "comentario") });
  if ("erro" in lido) return { erro: lido.erro, valores: { comentario: texto(dados, "comentario") } };
  try {
    await api(`/inscricoes/${seg(id)}/avaliacao`, { metodo: "POST", token: await token(id), corpo: lido });
  } catch (e) {
    return { erro: mensagemDeErro(e, id), valores: { comentario: texto(dados, "comentario") } };
  }
  refresh();
  return { ok: true, mensagem: "Obrigado! Sua resposta ajuda a Secretaria a melhorar os próximos eventos." };
}

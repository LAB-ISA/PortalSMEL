"use server";

import type { InscricaoCriada } from "@festival-de-verao/shared-types";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { destinoSeguro } from "@/lib/destino";
import { lerRascunho, montarCorpoInscricao } from "@/lib/inscricao";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

export interface EstadoInscricao {
  erro?: string;
  criada?: InscricaoCriada;
}

const ILEGIVEL = "Não foi possível ler o formulário. Recarregue a página.";

function lerCategoria(json: string): { id: string; atletasMin: number; atletasMax: number } | null {
  try {
    const c = JSON.parse(json) as Record<string, unknown>;
    if (typeof c?.id !== "string" || !Number.isInteger(c.atletasMin) || !Number.isInteger(c.atletasMax)) return null;
    return { id: c.id, atletasMin: c.atletasMin as number, atletasMax: c.atletasMax as number };
  } catch {
    return null;
  }
}

/** Cria a inscrição. As regras de vaga, idade e documentos ficam na API; aqui só se poupa uma ida à toa. */
export async function inscrever(_estado: EstadoInscricao, dados: FormData): Promise<EstadoInscricao> {
  const volta = destinoSeguro(String(dados.get("volta") ?? ""));
  const rascunho = lerRascunho(String(dados.get("rascunho") ?? ""));
  const categoria = lerCategoria(String(dados.get("categoria") ?? ""));
  if (!rascunho || !categoria) return { erro: ILEGIVEL };

  const montado = montarCorpoInscricao(rascunho, categoria);
  if ("erro" in montado) return { erro: montado.erro };

  const token = await lerToken("usuario");
  if (!token) redirect(urlSessaoExpirada("usuario", volta));

  let criada: InscricaoCriada;
  try {
    criada = await api<InscricaoCriada>("/inscricoes", { metodo: "POST", token, corpo: montado.corpo });
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.status === 401) redirect(urlSessaoExpirada("usuario", volta));
      return { erro: e.message };
    }
    throw e;
  }
  // Vagas e fila da categoria aparecem nas páginas públicas.
  updateTag("eventos");
  return { criada };
}

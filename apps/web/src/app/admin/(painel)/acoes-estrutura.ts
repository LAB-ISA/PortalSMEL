"use server";

import type { GrupoEstrutura, ItemEstrutura, SituacaoItemEstrutura, TarefaEstrutura } from "@festival-de-verao/shared-types";
import { exigirAdmin } from "@/lib/api/admin";
import { api, ErroApi, type MetodoHttp } from "@/lib/api/cliente";

export interface ResultadoAcaoEstrutura<T> {
  ok: boolean;
  erro?: string;
  dados?: T;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9-]{1,120}$/;
const invalido = { ok: false, erro: "Identificador inválido." } as const;

async function chamar<T>(caminho: `/${string}`, metodo: MetodoHttp, corpo?: unknown): Promise<ResultadoAcaoEstrutura<T>> {
  const { token } = await exigirAdmin();
  try {
    const dados = await api<T>(caminho, { metodo, token, ...(corpo === undefined ? {} : { corpo }) });
    return { ok: true, dados };
  } catch (e) {
    if (e instanceof ErroApi) return { ok: false, erro: e.message };
    console.error("[estrutura]", e instanceof Error ? e.message : "Erro inesperado");
    return { ok: false, erro: "Não foi possível concluir a operação. Tente novamente." };
  }
}

export interface DadosItem {
  grupo: GrupoEstrutura;
  nome: string;
  quantidade: number;
  unidade: string | null;
  situacao: SituacaoItemEstrutura;
  fornecedor: string | null;
  observacao: string | null;
}

export async function criarItemEstrutura(eventoSlug: string, dados: DadosItem) {
  if (!SLUG.test(eventoSlug)) return invalido;
  return chamar<ItemEstrutura>(`/admin/eventos/${eventoSlug}/estrutura/itens`, "POST", dados);
}

export async function editarItemEstrutura(id: string, dados: Partial<DadosItem>) {
  if (!UUID.test(id)) return invalido;
  return chamar<ItemEstrutura>(`/admin/estrutura/itens/${id}`, "PATCH", dados);
}

export async function removerItemEstrutura(id: string) {
  if (!UUID.test(id)) return invalido;
  return chamar<void>(`/admin/estrutura/itens/${id}`, "DELETE");
}

export interface DadosTarefa {
  titulo: string;
  responsavel: string | null;
  prazo: string | null;
}

export async function criarTarefaEstrutura(eventoSlug: string, dados: DadosTarefa) {
  if (!SLUG.test(eventoSlug)) return invalido;
  return chamar<TarefaEstrutura>(`/admin/eventos/${eventoSlug}/estrutura/tarefas`, "POST", dados);
}

export async function editarTarefaEstrutura(id: string, dados: Partial<DadosTarefa> & { concluida?: boolean }) {
  if (!UUID.test(id)) return invalido;
  return chamar<TarefaEstrutura>(`/admin/estrutura/tarefas/${id}`, "PATCH", dados);
}

export async function removerTarefaEstrutura(id: string) {
  if (!UUID.test(id)) return invalido;
  return chamar<void>(`/admin/estrutura/tarefas/${id}`, "DELETE");
}

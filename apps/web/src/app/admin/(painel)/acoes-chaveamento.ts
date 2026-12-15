"use server";

import type { ChaveamentoAdmin, ConfigSorteio, Placar } from "@festival-de-verao/shared-types";
import { exigirAdmin } from "@/lib/api/admin";
import { api, ErroApi } from "@/lib/api/cliente";

export interface ResultadoAcaoChave {
  ok: boolean;
  erro?: string;
  mensagem?: string;
  chave?: ChaveamentoAdmin;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function chamar(caminho: `/${string}`, metodo: "POST" | "PATCH" | "PUT" | "DELETE", corpo: unknown, mensagem: string): Promise<ResultadoAcaoChave> {
  const { token } = await exigirAdmin();
  try {
    const chave = await api<ChaveamentoAdmin>(caminho, { metodo, token, ...(corpo === undefined ? {} : { corpo }) });
    return { ok: true, chave, mensagem };
  } catch (e) {
    if (e instanceof ErroApi) return { ok: false, erro: e.message };
    console.error("[chaveamento]", e instanceof Error ? e.message : "Erro inesperado");
    return { ok: false, erro: "Não foi possível concluir a operação. Tente novamente." };
  }
}

const invalido: ResultadoAcaoChave = { ok: false, erro: "Identificador inválido." };
const categoria = (id: string): `/${string}` => `/admin/categorias/${encodeURIComponent(id)}/chaveamento`;
const participante = (id: string): `/${string}` => `/admin/chaveamento/participantes/${encodeURIComponent(id)}`;

export async function sortearChave(categoriaId: string, config: ConfigSorteio): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId)) return invalido;
  const corpo = {
    formato: config.formato,
    ...(config.formato === "GRUPOS_MATA_MATA" ? { grupos: config.grupos, classificados: config.classificados } : {}),
  };
  return chamar(`${categoria(categoriaId)}/sorteio`, "POST", corpo, "Sorteio feito.");
}

export async function adicionarParticipanteChave(categoriaId: string, nome: string): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId)) return invalido;
  const limpo = nome.trim();
  if (!limpo) return { ok: false, erro: "Informe o nome do participante." };
  return chamar(`${categoria(categoriaId)}/participantes`, "POST", { nome: limpo.slice(0, 200) }, `${limpo} cadastrado.`);
}

export async function atualizarParticipanteChave(
  participanteId: string,
  dados: { cabecaDeChave?: boolean; situacao?: "NO_SORTEIO" | "ESPERA" },
): Promise<ResultadoAcaoChave> {
  if (!UUID.test(participanteId)) return invalido;
  return chamar(participante(participanteId), "PATCH", dados, "Participante atualizado.");
}

export async function removerParticipanteChave(participanteId: string): Promise<ResultadoAcaoChave> {
  if (!UUID.test(participanteId)) return invalido;
  return chamar(participante(participanteId), "DELETE", undefined, "Participante apagado.");
}

export async function salvarPlacarChave(categoriaId: string, partidaId: string, placar: Placar | null): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !/^[a-z0-9-]{1,20}$/.test(partidaId)) return invalido;
  const caminho: `/${string}` = `${categoria(categoriaId)}/placares/${encodeURIComponent(partidaId)}`;
  if (!placar) return chamar(caminho, "DELETE", undefined, "Placar apagado.");
  const finalizada = placar.finalizada ?? true;
  const corpo = {
    a: placar.a,
    b: placar.b,
    finalizada,
    ...(placar.penaltis ? { desempateA: placar.penaltis.a, desempateB: placar.penaltis.b } : { desempate: placar.desempate }),
  };
  return chamar(
    caminho,
    "PUT",
    corpo,
    finalizada ? "Partida finalizada. Os resultados da categoria foram atualizados." : "Placar atualizado (partida em andamento).",
  );
}

export async function substituirParticipanteChave(categoriaId: string, saiId: string, entraId: string): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !UUID.test(saiId) || !UUID.test(entraId)) return invalido;
  return chamar(`${categoria(categoriaId)}/substituicao`, "POST", { saiId, entraId }, "Substituição feita.");
}

/** Hora e quadra de uma partida (os dois vazios tiram). Aparecem na "Minha chave", no placar ao vivo e no telão. */
export async function salvarAgendaChave(categoriaId: string, partidaId: string, agenda: { horario: string; quadra: string }): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !/^[a-z0-9-]{1,20}$/.test(partidaId)) return invalido;
  const corpo = { horario: agenda.horario.trim().slice(0, 20), quadra: agenda.quadra.trim().slice(0, 60) };
  const vazio = !corpo.horario && !corpo.quadra;
  return chamar(`${categoria(categoriaId)}/agenda/${encodeURIComponent(partidaId)}`, "PUT", corpo, vazio ? "Hora e quadra tiradas." : "Hora e quadra salvas.");
}

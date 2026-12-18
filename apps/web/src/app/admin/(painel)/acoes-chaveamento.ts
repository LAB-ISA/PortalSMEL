"use server";

import { ACOES_PARTIDA, type AcaoPartida, type AlteracaoPlacar, type ChaveamentoAdmin, type ConfigSorteio, type Placar, type RegrasSets } from "@festival-de-verao/shared-types";
import { BATERIA_ID, type ForaDaProva, type RegrasProva } from "@festival-de-verao/shared-types";
import { exigirAdmin } from "@/lib/api/admin";
import { api, ErroApi } from "@/lib/api/cliente";

export interface ResultadoAcaoChave {
  ok: boolean;
  erro?: string;
  mensagem?: string;
  chave?: ChaveamentoAdmin;
  /** Outra pessoa mexeu antes (409): a tela troca pelo que está valendo. */
  conflito?: boolean;
  /** O servidor não pôde responder agora (API fora do ar ou erro dela): o toque vale a pena tentar de novo depois. */
  temporario?: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function chamar(caminho: `/${string}`, metodo: "POST" | "PATCH" | "PUT" | "DELETE", corpo: unknown, mensagem: string): Promise<ResultadoAcaoChave> {
  const { token } = await exigirAdmin();
  try {
    const chave = await api<ChaveamentoAdmin>(caminho, { metodo, token, ...(corpo === undefined ? {} : { corpo }) });
    return { ok: true, chave, mensagem };
  } catch (e) {
    if (e instanceof ErroApi) return { ok: false, erro: e.message, conflito: e.status === 409, ...(e.status >= 500 ? { temporario: true } : {}) };
    console.error("[chaveamento]", e instanceof Error ? e.message : "Erro inesperado");
    return { ok: false, erro: "Não foi possível concluir a operação. Tente novamente.", temporario: true };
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

const PARTIDA = /^[a-z0-9-]{1,20}$/;

function corpoDoPlacar(placar: Placar) {
  return {
    a: placar.a,
    b: placar.b,
    finalizada: placar.finalizada ?? true,
    ...(placar.sets || placar.atual ? { sets: placar.sets ?? [], atual: placar.atual ?? null } : {}),
    ...(placar.penaltis ? { desempateA: placar.penaltis.a, desempateB: placar.penaltis.b } : { desempate: placar.desempate }),
  };
}

/** Recusa (409): outra pessoa mexeu antes. Vai junto a chave atual, para a tela mostrar o que está valendo. */
async function comChaveAtual(r: ResultadoAcaoChave, categoriaId: string): Promise<ResultadoAcaoChave> {
  if (r.ok || !r.conflito) return r;
  try {
    const { token } = await exigirAdmin();
    return { ...r, chave: await api<ChaveamentoAdmin>(categoria(categoriaId), { token }) };
  } catch {
    return r;
  }
}

/**
 * Lança, corrige, marca um ponto (placar parcial) ou (placar null) apaga. Manda a versão que a tela estava vendo: se
 * outra pessoa mexeu antes, a API recusa (409). `operacaoId` impede que o mesmo toque seja gravado duas vezes.
 */
export async function salvarPlacarChave(
  categoriaId: string,
  partidaId: string,
  placar: Placar | null,
  versao: number,
  operacaoId?: string,
): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !PARTIDA.test(partidaId) || !Number.isInteger(versao) || versao < 0) return invalido;
  const caminho: `/${string}` = `${categoria(categoriaId)}/placares/${encodeURIComponent(partidaId)}`;
  const r = placar
    ? await chamar(
        caminho,
        "PUT",
        { ...corpoDoPlacar(placar), versao, ...(operacaoId && UUID.test(operacaoId) ? { operacaoId } : {}) },
        placar.finalizada === false ? "Ponto registrado." : "Resultado salvo. Os resultados da categoria foram atualizados.",
      )
    : await chamar(`${caminho}?versao=${versao}`, "DELETE", undefined, "Placar apagado. Fica registrado no histórico.");
  return comChaveAtual(r, categoriaId);
}

const FEITO: Record<AcaoPartida, string> = {
  iniciar: "Partida iniciada.",
  pausar: "Partida pausada.",
  retomar: "Partida retomada.",
  finalizar: "Partida finalizada. O resultado está em rascunho nos Resultados.",
  assumir: "Você está controlando esta partida.",
  liberar: "Controle liberado.",
  solicitar_correcao: "Correção enviada para a Administração aprovar.",
  aprovar_correcao: "Correção aprovada.",
  recusar_correcao: "Correção recusada. O resultado anterior continua.",
};

/** Iniciar, pausar, retomar, finalizar, assumir, liberar e correção (as regras e permissões são conferidas na API). */
export async function acaoPartidaChave(
  categoriaId: string,
  partidaId: string,
  pedido: { acao: AcaoPartida; versao: number; operacaoId?: string; motivo?: string; placar?: Placar },
): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !PARTIDA.test(partidaId) || !ACOES_PARTIDA.includes(pedido.acao)) return invalido;
  const corpo = {
    acao: pedido.acao,
    versao: pedido.versao,
    ...(pedido.operacaoId && UUID.test(pedido.operacaoId) ? { operacaoId: pedido.operacaoId } : {}),
    ...(pedido.motivo ? { motivo: pedido.motivo.trim().slice(0, 300) } : {}),
    ...(pedido.placar ? { placar: corpoDoPlacar(pedido.placar) } : {}),
  };
  const r = await chamar(`${categoria(categoriaId)}/partidas/${encodeURIComponent(partidaId)}/acoes`, "POST", corpo, FEITO[pedido.acao]);
  return comChaveAtual(r, categoriaId);
}

/** A chave como está agora (a tela de controle confere de tempos em tempos) e o sinal de quem está controlando. */
export async function conferirPartidaChave(categoriaId: string, partidaId: string, sinal: boolean): Promise<ChaveamentoAdmin | null> {
  if (!UUID.test(categoriaId) || !PARTIDA.test(partidaId)) return null;
  const { token } = await exigirAdmin();
  try {
    if (sinal) await api(`${categoria(categoriaId)}/partidas/${encodeURIComponent(partidaId)}/sinal`, { metodo: "POST", token });
    return await api<ChaveamentoAdmin>(categoria(categoriaId), { token });
  } catch {
    return null;
  }
}

/** A chave como está agora, para os telões. */
export async function conferirChave(categoriaId: string): Promise<ChaveamentoAdmin | null> {
  if (!UUID.test(categoriaId)) return null;
  const { token } = await exigirAdmin();
  try {
    return await api<ChaveamentoAdmin>(categoria(categoriaId), { token });
  } catch {
    return null;
  }
}

/** Histórico do placar da categoria (só administração e gestor da modalidade). */
export async function historicoPlacarChave(categoriaId: string): Promise<{ ok: boolean; itens?: AlteracaoPlacar[]; erro?: string }> {
  if (!UUID.test(categoriaId)) return { ok: false, erro: "Identificador inválido." };
  const { token } = await exigirAdmin();
  try {
    return { ok: true, itens: await api<AlteracaoPlacar[]>(`${categoria(categoriaId)}/historico`, { token }) };
  } catch (e) {
    if (e instanceof ErroApi) return { ok: false, erro: e.message };
    return { ok: false, erro: "Não foi possível carregar o histórico." };
  }
}

export async function substituirParticipanteChave(categoriaId: string, saiId: string, entraId: string): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !UUID.test(saiId) || !UUID.test(entraId)) return invalido;
  return chamar(`${categoria(categoriaId)}/substituicao`, "POST", { saiId, entraId }, "Substituição feita.");
}

/** Sets ou pontos corridos (null). Só antes do primeiro placar. */
export async function salvarRegrasChave(categoriaId: string, regras: RegrasSets | null): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId)) return invalido;
  return chamar(`${categoria(categoriaId)}/regras`, "PUT", regras ? { emSets: true, ...regras } : { emSets: false }, "Forma de disputa salva.");
}

export interface MarcaEnviada {
  participanteId: string;
  tempo?: number;
  ondas?: number[];
  fora?: ForaDaProva;
}

/** Sorteia (ou sorteia de novo) as baterias de uma prova. */
export async function montarProvaChave(categoriaId: string, regras: RegrasProva): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId)) return invalido;
  const { tipo, porBateria, avancam, ondas, casas } = regras;
  return chamar(`${categoria(categoriaId)}/prova`, "POST", { tipo, porBateria, avancam, ondas, casas }, "Baterias sorteadas.");
}

export async function salvarBateriaChave(
  categoriaId: string,
  bateriaId: string,
  pedido: { versao: number; finalizar: boolean; marcas: MarcaEnviada[] },
): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !BATERIA_ID.test(bateriaId)) return invalido;
  const r = await chamar(
    `${categoria(categoriaId)}/prova/baterias/${bateriaId}`,
    "PUT",
    pedido,
    pedido.finalizar ? "Bateria finalizada." : "Resultado parcial salvo.",
  );
  return comChaveAtual(r, categoriaId);
}

/** Hora e lugar de uma partida (os dois vazios tiram). Aparecem na "Minha chave", no placar ao vivo e no telão. */
export async function salvarAgendaChave(categoriaId: string, partidaId: string, agenda: { horario: string; quadra: string }): Promise<ResultadoAcaoChave> {
  if (!UUID.test(categoriaId) || !/^[a-z0-9-]{1,20}$/.test(partidaId)) return invalido;
  const corpo = { horario: agenda.horario.trim().slice(0, 20), quadra: agenda.quadra.trim().slice(0, 60) };
  const vazio = !corpo.horario && !corpo.quadra;
  return chamar(`${categoria(categoriaId)}/agenda/${encodeURIComponent(partidaId)}`, "PUT", corpo, vazio ? "Hora e lugar tirados." : "Hora e lugar salvos.");
}

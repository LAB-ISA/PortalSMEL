import type { AcaoPartida, ChaveamentoAdmin, EstadoPartida, Placar } from "@festival-de-verao/shared-types";

/** O que o Controle de Partidas aceita guardar no aparelho quando não há sinal. O resto precisa do servidor na hora. */
export const ACOES_OFFLINE = ["iniciar", "pausar", "retomar", "finalizar"] as const satisfies readonly AcaoPartida[];
export type AcaoOffline = (typeof ACOES_OFFLINE)[number];

/** Passou disto, o aparelho para de guardar (um jogo inteiro tem algumas dezenas de toques). */
export const MAX_FILA = 500;

/**
 * Um toque guardado no aparelho. O `id` é o `operacaoId` que a API já usa: reenviar o mesmo toque nunca grava duas vezes.
 */
export interface OperacaoOffline {
  id: string;
  adminId: string;
  categoriaId: string;
  partidaId: string;
  /** "placar" marca um ponto (placar parcial); "acao" é iniciar, pausar, retomar ou finalizar. */
  tipo: "placar" | "acao";
  acao?: AcaoOffline;
  placar?: Placar;
  criadoEm: string;
  /** Tela da partida, para o aviso de conflito levar de volta a ela. */
  href?: string;
  /** Versão da partida que estava na tela quando a pessoa tocou. Só a primeira do grupo conta; as outras seguem a resposta. */
  versaoBase: number;
  /** "conflito": o servidor recusou. Fica parada, com o motivo, até a pessoa escolher o que vale. */
  estado: "pendente" | "conflito";
  erro?: string;
  /** A pessoa escolheu o placar do aparelho: antes de enviar, pega a versão que está valendo no servidor. */
  atualizar?: boolean;
}

const CHAVE = "smel-fila-partidas-v1";

export const grupoDe = (o: Pick<OperacaoOffline, "categoriaId" | "partidaId">) => `${o.categoriaId}/${o.partidaId}`;

function valida(o: unknown): o is OperacaoOffline {
  if (!o || typeof o !== "object") return false;
  const x = o as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.adminId === "string" &&
    typeof x.categoriaId === "string" &&
    typeof x.partidaId === "string" &&
    (x.tipo === "placar" || x.tipo === "acao") &&
    typeof x.versaoBase === "number" &&
    (x.estado === "pendente" || x.estado === "conflito")
  );
}

export function lerFila(armazem: Pick<Storage, "getItem"> = localStorage): OperacaoOffline[] {
  try {
    const bruto = JSON.parse(armazem.getItem(CHAVE) ?? "[]") as unknown;
    return Array.isArray(bruto) ? bruto.filter(valida) : [];
  } catch {
    return [];
  }
}

/** Devolve false quando o aparelho não deixou guardar (cheio ou bloqueado): quem chamou avisa a pessoa. */
export function gravarFila(ops: OperacaoOffline[], armazem: Pick<Storage, "setItem"> = localStorage): boolean {
  try {
    armazem.setItem(CHAVE, JSON.stringify(ops));
    return true;
  } catch {
    return false;
  }
}

/**
 * Como a partida fica no aparelho depois dos toques que ainda não foram enviados. Cada toque diz o valor final (o
 * placar inteiro, o estado novo), então aplicar de novo o que o servidor já gravou dá o mesmo resultado.
 */
export function aplicarOperacoes(base: { estado: EstadoPartida; placar: Placar | null }, ops: OperacaoOffline[]): { estado: EstadoPartida; placar: Placar | null } {
  let { estado, placar } = base;
  for (const o of ops) {
    if (o.tipo === "placar") {
      if (o.placar) placar = o.placar;
      continue;
    }
    if (o.acao === "iniciar") {
      estado = "em_andamento";
      placar = placar ?? { a: 0, b: 0, desempate: null, finalizada: false };
    } else if (o.acao === "pausar") estado = "pausada";
    else if (o.acao === "retomar") estado = "em_andamento";
    else if (o.acao === "finalizar") {
      estado = "finalizada";
      if (o.placar) placar = o.placar;
    }
  }
  return { estado, placar };
}

export interface ResultadoEnvio {
  ok: boolean;
  erro?: string;
  chave?: ChaveamentoAdmin;
}

export interface SaidaDaFila {
  ops: OperacaoOffline[];
  /** A chave mais recente de cada categoria, para as telas abertas se atualizarem. */
  chaves: ChaveamentoAdmin[];
  /** Quantos toques foram enviados e aceitos. */
  enviados: number;
  /** A rede caiu no meio: o resto continua guardado. */
  semRede: boolean;
}

/**
 * Envia os toques de `adminId`, partida por partida e na ordem em que foram dados. Cada um leva a versão que a resposta
 * do anterior trouxe; o primeiro leva a que a pessoa estava vendo. Recusa do servidor deixa a partida parada em
 * "conflito" (nada é sobrescrito sozinho) e as outras seguem. Falha de rede interrompe tudo e nada se perde.
 * `enviar` recebe a versão (null = buscar a que está valendo) e lança erro quando não há rede.
 */
export async function enviarFila(
  fila: OperacaoOffline[],
  adminId: string,
  enviar: (op: OperacaoOffline, versao: number | null) => Promise<ResultadoEnvio>,
): Promise<SaidaDaFila> {
  const ops = fila.map((o) => ({ ...o }));
  const chaves = new Map<string, ChaveamentoAdmin>();
  const feitos = new Set<string>();
  const parados = new Set<string>();
  const versoes = new Map<string, number>();
  let semRede = false;

  for (const op of ops) {
    if (semRede) break;
    const grupo = grupoDe(op);
    if (op.adminId !== adminId || parados.has(grupo)) continue;
    if (op.estado === "conflito") {
      parados.add(grupo);
      continue;
    }
    const versao = op.atualizar && !versoes.has(grupo) ? null : (versoes.get(grupo) ?? op.versaoBase);
    let r: ResultadoEnvio;
    try {
      r = await enviar(op, versao);
    } catch {
      semRede = true;
      break;
    }
    if (r.ok) {
      feitos.add(op.id);
      if (r.chave) {
        chaves.set(r.chave.categoriaId, r.chave);
        versoes.set(grupo, r.chave.registros?.[op.partidaId]?.versao ?? 0);
      }
    } else {
      op.estado = "conflito";
      op.erro = r.erro ?? "O servidor não aceitou este toque.";
      op.atualizar = false;
      if (r.chave) chaves.set(r.chave.categoriaId, r.chave);
      parados.add(grupo);
    }
  }
  return { ops: ops.filter((o) => !feitos.has(o.id)), chaves: [...chaves.values()], enviados: feitos.size, semRede };
}

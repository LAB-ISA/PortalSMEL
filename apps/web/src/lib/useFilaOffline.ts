"use client";

import { estadoAtual, type ChaveamentoAdmin } from "@festival-de-verao/shared-types";
import { useSyncExternalStore } from "react";
import { acaoPartidaChave, conferirPartidaChave, salvarPlacarChave } from "@/app/admin/(painel)/acoes-chaveamento";
import { enviarFila, gravarFila, grupoDe, lerFila, MAX_FILA, type OperacaoOffline, type ResultadoEnvio } from "./filaOffline";

/** Sem resposta neste tempo, conta como sem sinal (celular com uma barra só trava em vez de falhar). */
const LIMITE_MS = 20_000;

interface Estado {
  ops: OperacaoOffline[];
  sincronizando: boolean;
  /** Quando a fila esvaziou depois de enviar (para mostrar "Tudo enviado" por uns instantes). */
  enviadoEm: number;
}

const VAZIO: Estado = { ops: [], sincronizando: false, enviadoEm: 0 };
let estado: Estado = VAZIO;
let iniciado = false;
const ouvintes = new Set<() => void>();
const ouvintesChave = new Set<(chave: ChaveamentoAdmin) => void>();

function avisar() {
  for (const o of ouvintes) o();
}

function definir(parcial: Partial<Estado>) {
  estado = { ...estado, ...parcial };
  avisar();
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  estado = { ...estado, ops: lerFila() };
  // Outra aba do mesmo aparelho mexeu na fila.
  window.addEventListener("storage", () => definir({ ops: lerFila() }));
}

const assinar = (ouvinte: () => void) => {
  iniciar();
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
};

/** Os toques guardados neste aparelho e se o envio está em andamento. */
export function useFilaOffline(): Estado {
  return useSyncExternalStore(
    assinar,
    () => {
      iniciar();
      return estado;
    },
    () => VAZIO,
  );
}

/** Chama quando uma tela aberta precisa saber da chave que o envio acabou de trazer. */
export function aoReceberChave(ouvinte: (chave: ChaveamentoAdmin) => void): () => void {
  ouvintesChave.add(ouvinte);
  return () => ouvintesChave.delete(ouvinte);
}

function guardar(ops: OperacaoOffline[]): boolean {
  const ok = gravarFila(ops);
  if (ok) definir({ ops });
  return ok;
}

/** Guarda o toque no aparelho. Falso quando não coube (fila cheia ou aparelho sem espaço): a pessoa precisa saber. */
export function enfileirar(op: Omit<OperacaoOffline, "estado">): boolean {
  iniciar();
  if (estado.ops.length >= MAX_FILA) return false;
  return guardar([...estado.ops, { ...op, estado: "pendente" }]);
}

/** A pessoa escolheu o placar do servidor: os toques parados desta partida são descartados. */
export function descartarPartida(categoriaId: string, partidaId: string, adminId: string) {
  const g = grupoDe({ categoriaId, partidaId });
  guardar(estado.ops.filter((o) => !(o.adminId === adminId && grupoDe(o) === g)));
}

/** A pessoa escolheu o placar do aparelho: os toques voltam para a fila e o primeiro pega a versão que está valendo. */
export function usarDoAparelho(categoriaId: string, partidaId: string, adminId: string) {
  const g = grupoDe({ categoriaId, partidaId });
  let primeiro = true;
  guardar(
    estado.ops.map((o) => {
      if (o.adminId !== adminId || grupoDe(o) !== g) return o;
      const { erro: _erro, ...resto } = o;
      void _erro;
      const refeito: OperacaoOffline = { ...resto, estado: "pendente", ...(primeiro ? { atualizar: true } : {}) };
      primeiro = false;
      return refeito;
    }),
  );
}

const comLimite = <T,>(p: Promise<T>): Promise<T> =>
  Promise.race([p, new Promise<never>((_, falha) => window.setTimeout(() => falha(new Error("sem resposta")), LIMITE_MS))]);

async function executar(op: OperacaoOffline, versao: number | null): Promise<ResultadoEnvio> {
  let v = versao;
  if (v === null) {
    const atual = await comLimite(conferirPartidaChave(op.categoriaId, op.partidaId, false));
    if (!atual) throw new Error("sem resposta");
    v = atual.registros?.[op.partidaId]?.versao ?? 0;
    // Quem escolheu o placar do aparelho não precisa repetir o que o servidor já tem (iniciar uma partida já iniciada).
    const noServidor = estadoAtual(atual.registros?.[op.partidaId]?.estado, atual.placares?.[op.partidaId]);
    const jaFeito = (op.acao === "iniciar" && (noServidor === "em_andamento" || noServidor === "pausada")) || (op.acao === "pausar" && noServidor === "pausada") || (op.acao === "retomar" && noServidor === "em_andamento");
    if (op.tipo === "acao" && jaFeito) return { ok: true, chave: atual };
  }
  const r = await comLimite(
    op.tipo === "placar" && op.placar
      ? salvarPlacarChave(op.categoriaId, op.partidaId, op.placar, v, op.id)
      : acaoPartidaChave(op.categoriaId, op.partidaId, { acao: op.acao!, versao: v, operacaoId: op.id, ...(op.placar ? { placar: op.placar } : {}) }),
  );
  // Servidor fora do ar não é recusa: fica na fila para tentar de novo.
  if (!r.ok && r.temporario) throw new Error("servidor indisponível");
  return r;
}

/** Envia o que está guardado (só os toques de quem está logado). Pode ser chamada à vontade: uma rodada por vez. */
export async function sincronizar(adminId: string): Promise<void> {
  iniciar();
  if (estado.sincronizando || typeof navigator === "undefined" || !navigator.onLine) return;
  if (!estado.ops.some((o) => o.adminId === adminId && o.estado === "pendente")) return;
  definir({ sincronizando: true });
  const inicio = estado.ops;
  try {
    const saida = await enviarFila(inicio, adminId, executar);
    // Toques dados (ou descartados) enquanto o envio rodava: os novos entram no fim, os descartados não voltam.
    const antes = new Set(inicio.map((o) => o.id));
    const agora = new Set(estado.ops.map((o) => o.id));
    const ops = [...saida.ops.filter((o) => agora.has(o.id)), ...estado.ops.filter((o) => !antes.has(o.id))];
    gravarFila(ops);
    const acabou = saida.enviados > 0 && !ops.some((o) => o.adminId === adminId);
    definir({ ops, sincronizando: false, ...(acabou ? { enviadoEm: Date.now() } : {}) });
    for (const chave of saida.chaves) for (const o of ouvintesChave) o(chave);
  } catch {
    definir({ sincronizando: false });
  }
}

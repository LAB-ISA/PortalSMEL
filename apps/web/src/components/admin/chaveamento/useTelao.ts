"use client";

import type { ChaveamentoAdmin } from "@festival-de-verao/shared-types";
import { useEffect, useState } from "react";
import { conferirChave } from "@/app/admin/(painel)/acoes-chaveamento";

/** O aviso em tempo real atualiza na hora; esta consulta cobre quando ele cai. */
const CONFERIR_MS = 5_000;

/** O que os dois telões têm em comum: chave sempre em dia, tela sem apagar e o estado de tela cheia. */
export function useTelao(inicial: ChaveamentoAdmin) {
  const [chave, setChave] = useState(inicial);
  const [semConexao, setSemConexao] = useState(false);
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    let parado = false;
    let conferindo = false;
    async function conferir() {
      if (conferindo || document.visibilityState !== "visible") return;
      conferindo = true;
      const nova = await conferirChave(inicial.categoriaId).catch(() => null);
      conferindo = false;
      if (parado) return;
      // Sem resposta, o último placar continua na tela.
      setSemConexao(!nova);
      if (nova) setChave(nova);
    }
    const id = window.setInterval(conferir, CONFERIR_MS);
    const avisos = typeof EventSource === "undefined" ? null : new EventSource(`/ao-vivo/${encodeURIComponent(inicial.eventoSlug)}/avisos`);
    if (avisos) avisos.onmessage = () => void conferir();
    return () => {
      parado = true;
      window.clearInterval(id);
      avisos?.close();
    };
  }, [inicial.categoriaId, inicial.eventoSlug]);

  // A TV não pode apagar no meio do jogo.
  useEffect(() => {
    let trava: WakeLockSentinel | null = null;
    const pedir = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then(
        (t) => (trava = t),
        () => undefined,
      );
    };
    const aoMudar = () => setCheia(!!document.fullscreenElement);
    pedir();
    document.addEventListener("visibilitychange", pedir);
    document.addEventListener("fullscreenchange", aoMudar);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      document.removeEventListener("fullscreenchange", aoMudar);
      void trava?.release().catch(() => undefined);
    };
  }, []);

  return { chave, semConexao, cheia };
}

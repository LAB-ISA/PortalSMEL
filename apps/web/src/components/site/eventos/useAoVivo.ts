"use client";

import type { AoVivoEvento } from "@festival-de-verao/shared-types";
import { useEffect, useRef, useState } from "react";

/** Reserva para quando o aviso em tempo real não está ligado. */
export const INTERVALO_RESERVA_MS = 10_000;
/** Depois de uma recusa do servidor, quanto esperar para tentar ligar o aviso de novo. */
const RELIGAR_MS = 30_000;
/** Espalha os pedidos quando todo mundo é avisado ao mesmo tempo. */
const ESPALHAR_MS = 800;

/**
 * Placar ao vivo sempre em dia: o servidor avisa por SSE quando muda (só a versão) e a tela busca o conteúdo novo. Sem
 * o aviso (rede, limite de telas), pergunta a versão a cada 10 s. Aba escondida desliga a conexão.
 */
export function useAoVivo(eventoSlug: string, inicial: AoVivoEvento): AoVivoEvento {
  const [dados, setDados] = useState(inicial);
  const versao = useRef(inicial.versao);

  useEffect(() => {
    const base = `/ao-vivo/${encodeURIComponent(eventoSlug)}`;
    let fonte: EventSource | null = null;
    let parado = false;
    let religar: number | undefined;

    async function atualizar(nova: string) {
      if (nova === versao.current) return;
      versao.current = nova;
      await new Promise((ok) => window.setTimeout(ok, Math.random() * ESPALHAR_MS));
      try {
        const r = await fetch(`${base}/dados`, { cache: "no-store" });
        if (!r.ok) throw new Error("sem dados");
        const d = (await r.json()) as AoVivoEvento;
        versao.current = d.versao;
        if (!parado) setDados(d);
      } catch {
        versao.current = ""; // tenta de novo no próximo aviso ou consulta
      }
    }

    function ligar() {
      if (parado || fonte || document.visibilityState !== "visible" || typeof EventSource === "undefined") return;
      fonte = new EventSource(`${base}/avisos`);
      fonte.onmessage = (e) => {
        try {
          const { versao: nova } = JSON.parse(e.data) as { versao?: string };
          if (nova) void atualizar(nova);
        } catch {
          // aviso ilegível: a consulta periódica cobre
        }
      };
      fonte.onerror = () => {
        // Queda de rede o navegador religa sozinho; recusa (CLOSED) só depois de um tempo.
        if (fonte?.readyState !== EventSource.CLOSED) return;
        desligar();
        religar = window.setTimeout(ligar, RELIGAR_MS);
      };
    }
    function desligar() {
      fonte?.close();
      fonte = null;
    }

    async function conferir() {
      if (document.visibilityState !== "visible" || fonte?.readyState === EventSource.OPEN) return;
      try {
        const r = await fetch(`${base}/versao`, { cache: "no-store" });
        if (r.ok) void atualizar(((await r.json()) as { versao: string }).versao);
      } catch {
        // sem internet: tenta na próxima volta
      }
    }
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") ligar();
      else desligar();
    };

    ligar();
    const id = window.setInterval(conferir, INTERVALO_RESERVA_MS);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      parado = true;
      window.clearInterval(id);
      window.clearTimeout(religar);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      desligar();
    };
  }, [eventoSlug]);

  return dados;
}

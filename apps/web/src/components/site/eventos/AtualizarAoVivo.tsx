"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Com que frequência a página pergunta se o placar mudou. */
export const INTERVALO_AO_VIVO_MS = 10_000;
/** Sem versão (Minha chave): remonta a página neste intervalo, como antes. */
const INTERVALO_SEM_VERSAO_MS = 20_000;

/**
 * Mantém o placar ao vivo em dia, só com a aba visível. Com `eventoSlug` e `versao`, pergunta a versão a cada 10 s
 * (resposta pequena, vinda do cache da API) e só remonta a página quando ela muda. Sem eles, remonta a cada 20 s.
 *
 * É o único ponto que sabe "como" chegam as mudanças: na etapa de tempo real, a pergunta periódica vira um aviso do
 * servidor (SSE) aqui dentro, sem mexer no resto da página. Não desenha nada.
 */
export function AtualizarAoVivo({ eventoSlug, versao }: { eventoSlug?: string; versao?: string } = {}) {
  const router = useRouter();

  useEffect(() => {
    if (!eventoSlug || !versao) {
      const id = window.setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, INTERVALO_SEM_VERSAO_MS);
      return () => window.clearInterval(id);
    }
    let parado = false;
    // A página remontada traz a versão nova e este efeito recomeça com ela.
    let atual = versao;
    async function conferir() {
      if (parado || document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/ao-vivo/${encodeURIComponent(eventoSlug!)}/versao`, { cache: "no-store" });
        if (!r.ok) return;
        const { versao: nova } = (await r.json()) as { versao?: string };
        if (nova && nova !== atual) {
          atual = nova;
          router.refresh();
        }
      } catch {
        // Sem internet: tenta de novo na próxima volta.
      }
    }
    const id = window.setInterval(conferir, INTERVALO_AO_VIVO_MS);
    // Voltou para a aba: confere na hora, sem esperar a próxima volta.
    const aoVoltar = () => void conferir();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      parado = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [eventoSlug, versao, router]);
  return null;
}

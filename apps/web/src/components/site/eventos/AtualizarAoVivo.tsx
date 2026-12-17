"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVALO_MS = 20_000;

/** Remonta a página de tempos em tempos com a aba visível ("Minha chave" e a lista do Controle de Partidas). */
export function AtualizarAoVivo({ intervaloMs = INTERVALO_MS }: { intervaloMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervaloMs);
    return () => window.clearInterval(id);
  }, [router, intervaloMs]);
  return null;
}

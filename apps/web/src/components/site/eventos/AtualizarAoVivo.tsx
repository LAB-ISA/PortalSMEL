"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVALO_MS = 20_000;

/** Mantém o placar ao vivo em dia: pede a página de novo a cada 20 s, só com a aba visível. Não desenha nada. */
export function AtualizarAoVivo() {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, INTERVALO_MS);
    return () => window.clearInterval(id);
  }, [router]);
  return null;
}

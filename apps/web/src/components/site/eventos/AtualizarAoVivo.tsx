"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVALO_MS = 20_000;

/** "Minha chave": remonta a página a cada 20 s com a aba visível. O placar ao vivo público usa useAoVivo. */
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

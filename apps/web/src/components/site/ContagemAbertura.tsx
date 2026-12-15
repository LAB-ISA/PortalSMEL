"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { textoAbertura } from "@/lib/abertura";
import { msAteAbrir } from "@/lib/contagem-abertura";

/** "Abre em 20/12 às 9h"; faltando menos de 24 h, a página se atualiza sozinha um segundo depois da abertura. */
export function ContagemAbertura({ abreEm, className }: { abreEm: string; className?: string }) {
  const router = useRouter();
  useEffect(() => {
    const ms = msAteAbrir(abreEm, Date.now());
    if (ms === null) return;
    const t = window.setTimeout(() => router.refresh(), ms + 1000);
    return () => window.clearTimeout(t);
  }, [abreEm, router]);
  return <span className={className}>{textoAbertura(abreEm)}</span>;
}

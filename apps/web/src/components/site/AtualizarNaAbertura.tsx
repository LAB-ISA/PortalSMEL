"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { atrasoDaTentativa } from "@/lib/contagem-abertura";

/**
 * Um por página: na hora da abertura das inscrições, pede ao servidor a versão nova da página (com folga sorteada e
 * novas tentativas enquanto ela continuar fechada; ver `atrasoDaTentativa`). Some quando a página volta aberta,
 * porque o servidor deixa de mandá-lo. Não mostra nada.
 */
export function AtualizarNaAbertura({ abreEm }: { abreEm: string }) {
  const router = useRouter();
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    const atraso = atrasoDaTentativa(abreEm, Date.now(), tentativa, Math.random());
    if (atraso === null) return;
    const t = window.setTimeout(() => {
      router.refresh();
      setTentativa((n) => n + 1);
    }, atraso);
    return () => window.clearTimeout(t);
  }, [abreEm, router, tentativa]);
  return null;
}

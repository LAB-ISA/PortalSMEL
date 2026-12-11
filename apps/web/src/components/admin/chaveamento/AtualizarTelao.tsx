"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icone } from "@/components/ui/Icone";

const INTERVALO_MS = 10_000;

/**
 * Mantém o telão em dia: pede a página de novo a cada 10 s (o que mudou no painel aparece sozinho). O botão de tela cheia
 * some quando a tela já está cheia, para não aparecer nada além da chave.
 */
export function AtualizarTelao() {
  const router = useRouter();
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, INTERVALO_MS);
    const aoMudar = () => setCheia(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", aoMudar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", aoMudar);
    };
  }, [router]);

  if (cheia) return null;
  return (
    <button
      type="button"
      onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
      className="fixed bottom-4 right-4 z-10 inline-flex min-h-12 items-center gap-2 rounded-full bg-marinho px-5 font-semibold text-white shadow-lg hover:bg-azul-escuro"
    >
      <Icone nome="olho" tamanho={18} /> Tela cheia
    </button>
  );
}

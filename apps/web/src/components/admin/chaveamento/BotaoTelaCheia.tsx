"use client";

import { Icone } from "@/components/ui/Icone";

/** Some quando a tela já está cheia, para não aparecer nada além do jogo. */
export function BotaoTelaCheia({ cheia }: { cheia: boolean }) {
  if (cheia) return null;
  return (
    <button
      type="button"
      onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
      className="fixed bottom-3 right-3 z-10 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-5 font-semibold text-marinho shadow-lg hover:bg-azul-claro"
    >
      <Icone nome="olho" tamanho={18} /> Tela cheia
    </button>
  );
}

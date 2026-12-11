"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { rodadasDosJogos } from "@/lib/tabela";
import type { Grupo } from "@/lib/tipos";
import { CartaoJogo } from "./CartaoJogo";

/** Jogos da fase de grupos, uma rodada por vez, com setas para trocar. Começa na última rodada (evento encerrado). */
export function JogosPorRodada({ grupos }: { grupos: Grupo[] }) {
  const rodadas = rodadasDosJogos(grupos.flatMap((g) => g.jogos));
  const grupoDoJogo = new Map(grupos.flatMap((g) => g.jogos.map((j) => [j.id, g.nome] as const)));
  const [indice, setIndice] = useState(rodadas.length - 1);
  const atual = rodadas[indice];
  if (!atual) return null;

  const seta =
    "flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 rounded-md bg-marinho px-2 py-1.5 text-white">
        <button type="button" className={seta} onClick={() => setIndice((i) => i - 1)} disabled={indice === 0} aria-label="Rodada anterior">
          <Icone nome="seta" tamanho={18} className="rotate-180" />
        </button>
        <p aria-live="polite" className="font-placar text-xl font-bold">
          {atual.rodada}ª rodada
        </p>
        <button
          type="button"
          className={seta}
          onClick={() => setIndice((i) => i + 1)}
          disabled={indice === rodadas.length - 1}
          aria-label="Próxima rodada"
        >
          <Icone nome="seta" tamanho={18} />
        </button>
      </div>
      <ul className="flex flex-col gap-3">
        {atual.jogos.map((j) => (
          <li key={j.id}>
            <CartaoJogo jogo={j} rotulo={grupos.length > 1 ? grupoDoJogo.get(j.id) : undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { bateriaDaVez, classificacaoDaProva, rotuloDaBateria, tabelaDaBateria, type Prova } from "@festival-de-verao/shared-types";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";

/** O telão de uma prova em baterias: a bateria da vez em letras grandes; no fim, o pódio. */
export function TelaoProva({ prova, nomes }: { prova: Prova; nomes: Record<string, string> }) {
  const podio = classificacaoDaProva(prova, nomes);
  const vez = bateriaDaVez(prova);
  if (!vez) return null;
  const linhas = podio
    ? podio.slice(0, 8).map((x) => ({ participanteId: x.participanteId, nome: x.nome, posicao: x.posicao, marca: "", avanca: false }))
    : tabelaDaBateria(prova, vez.bateria, nomes);
  const aoVivo = !podio && vez.bateria.estado === "em_andamento";
  const muitos = linhas.length > 5;

  return (
    <section aria-label={podio ? "Classificação" : "Bateria da vez"} className="flex min-h-0 flex-1 flex-col gap-[1.5vh]">
      <h2 className="flex items-center justify-center gap-3 text-[clamp(1.25rem,4vh,3rem)] font-bold uppercase tracking-wide">
        {aoVivo && <span aria-hidden className="size-[0.6em] rounded-full bg-pink motion-safe:animate-pulse" />}
        {podio ? "Classificação final" : `${aoVivo ? "Agora" : "A seguir"} · ${rotuloDaBateria(prova, vez.fase, vez.numero)}`}
      </h2>
      <ol className="flex min-h-0 flex-1 flex-col justify-center gap-[1vh]">
        {linhas.map((l) => (
          <li
            key={l.participanteId}
            className={cx(
              "flex items-center gap-[2vw] rounded-3xl border-4 bg-marinho-2 px-[2vw] font-bold leading-tight",
              muitos ? "py-[0.6vh] text-[clamp(1.125rem,4.2vh,3rem)]" : "py-[1.6vh] text-[clamp(1.5rem,6.5vh,4.5rem)]",
              l.posicao === 1 && (podio || l.marca) ? "border-amarelo text-amarelo" : l.avanca ? "border-verde-escuro" : "border-transparent",
            )}
          >
            <span className="w-[2.2em] shrink-0 tabular-nums">{l.posicao ? `${l.posicao}º` : "–"}</span>
            <span className="min-w-0 flex-1 truncate">{l.nome}</span>
            {l.avanca && <span className="shrink-0 text-[0.45em] uppercase tracking-wider">Passa</span>}
            {podio && l.posicao === 1 && <Icone nome="trofeu" tamanho={48} />}
            <span className="shrink-0 tabular-nums">{l.marca}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

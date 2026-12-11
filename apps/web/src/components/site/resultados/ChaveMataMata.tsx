import type { FaseMataMata } from "@/lib/tipos";
import { cx } from "@/lib/estilos";
import { Icone } from "@/components/ui/Icone";
import { CartaoJogo } from "./CartaoJogo";

/** Mata-mata em colunas, da primeira fase à final. A final fica em destaque, com o troféu. */
export function ChaveMataMata({ fases }: { fases: FaseMataMata[] }) {
  return (
    <ol className={cx("grid gap-6", fases.length >= 3 ? "md:grid-cols-3" : fases.length === 2 ? "md:grid-cols-2" : "md:max-w-md")}>
      {fases.map((f) => {
        const final = f.nome === "Final";
        return (
          <li key={f.nome} className="flex flex-col gap-3">
            <h4 className={cx("flex items-center gap-2 font-placar text-xl font-bold", final ? "text-marinho" : "text-tinta-2")}>
              {final && (
                <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-amarelo text-marinho">
                  <Icone nome="trofeu" tamanho={17} traco={2} />
                </span>
              )}
              {f.nome}
            </h4>
            <ul className="flex flex-col gap-3">
              {f.jogos.map((j) => (
                <li key={j.id}>
                  <CartaoJogo jogo={j} destaque={final} />
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

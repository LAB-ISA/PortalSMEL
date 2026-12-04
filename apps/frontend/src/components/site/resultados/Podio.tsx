import { Icone } from "@/components/ui/Icone";
import { FioBrasao } from "@/components/ui/Topo";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";
import { cx } from "@/lib/estilos";
import type { Resultado } from "@/lib/tipos";

type Colocado = Resultado["classificacao"][number];

/**
 * Estilo de cada lugar, na ordem 1º, 2º e 3º (a ordem da leitura). Na tela o pódio aparece como na premiação:
 * 2º à esquerda, 1º no meio e mais alto, 3º à direita (só a ordem visual muda, com `order`).
 * Medalhas e degraus em ouro, prata e bronze, com texto em marinho (contraste AA).
 */
const lugares = [
  {
    ordem: "order-2",
    altura: "h-36 sm:h-48",
    medalha: "from-[#fff1a8] via-[#ffd500] to-[#d9a400] ring-[#ffd500]/40",
    degrau: "from-[#ffe36b] to-[#e6b800]",
    atraso: "0.3s",
  },
  {
    ordem: "order-1",
    altura: "h-24 sm:h-32",
    medalha: "from-[#ffffff] via-[#dfe5ec] to-[#a9b4c2] ring-white/30",
    degrau: "from-[#eef2f6] to-[#bfc9d5]",
    atraso: "0.15s",
  },
  {
    ordem: "order-3",
    altura: "h-16 sm:h-24",
    medalha: "from-[#ffe0c2] via-[#eab387] to-[#c27f4a] ring-[#eab387]/40",
    degrau: "from-[#f6cfa8] to-[#d99b66]",
    atraso: "0s",
  },
];

export function Podio({ podio }: { podio: Colocado[] }) {
  return (
    <div className="relative isolate overflow-hidden rounded-md bg-marinho">
      {/* Holofote sobre o campeão e linhas de quadra ao fundo. */}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_55%_70%_at_50%_0%,rgba(255,213,0,0.22),transparent_70%)]" />
      <LinhasQuadra className="absolute left-1/2 top-1/2 -z-10 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 text-white/[0.06]" />

      <ol className="mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 px-3 pt-8 sm:gap-4 sm:px-8 sm:pt-12">
        {podio.map((c, i) => {
          const l = lugares[i];
          const campeao = i === 0;
          return (
            <li key={c.posicao} className={cx("flex min-w-0 flex-col items-center", l.ordem)} style={{ "--atraso": l.atraso } as React.CSSProperties}>
              <div className="podio-topo flex w-full flex-col items-center gap-2 pb-4 text-center">
                {campeao && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amarelo px-2.5 py-1 text-xs font-bold text-marinho sm:px-3 sm:text-sm">
                    <Icone nome="trofeu" tamanho={15} traco={2} />
                    Campeão
                  </span>
                )}
                <span
                  aria-hidden
                  className={cx(
                    "flex items-center justify-center rounded-full bg-linear-to-br font-placar font-bold text-marinho shadow-[inset_0_-3px_0_rgba(0,0,0,0.15),0_6px_16px_rgba(0,0,0,0.35)] ring-4",
                    l.medalha,
                    campeao ? "h-14 w-14 text-2xl sm:h-20 sm:w-20 sm:text-4xl" : "h-11 w-11 text-xl sm:h-14 sm:w-14 sm:text-2xl",
                  )}
                >
                  {c.posicao}
                </span>
                <span className={cx("w-full break-words font-placar font-bold leading-tight text-white", campeao ? "text-lg sm:text-3xl" : "text-base sm:text-2xl")}>
                  <span className="sr-only">{c.posicao}º lugar:</span>
                  {c.nome}
                </span>
              </div>
              <span
                aria-hidden
                className={cx(
                  "podio-degrau relative flex w-full items-start justify-center overflow-hidden rounded-t-md bg-linear-to-b pt-2 font-placar font-bold tabular-nums text-marinho/25 sm:pt-3",
                  l.altura,
                  l.degrau,
                  campeao ? "text-6xl sm:text-8xl" : "text-5xl sm:text-7xl",
                )}
              >
                {/* Tampo do degrau, mais claro, para dar volume. */}
                <span className="absolute inset-x-0 top-0 h-2 bg-white/50" />
                {c.posicao}º
              </span>
            </li>
          );
        })}
      </ol>
      <FioBrasao />
    </div>
  );
}

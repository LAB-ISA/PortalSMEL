import { ROTULO_ESTADO_PARTIDA, type EstadoPartida, type PartidaChave, numerosDoPlacar, resumoDosSets } from "@festival-de-verao/shared-types";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { CLASSE_ESTADO_PARTIDA } from "./estadoPartida";

/** O que o toque faz, escrito no pé do cartão. */
const ACAO: Record<EstadoPartida, string> = {
  programada: "Abrir para iniciar",
  em_andamento: "Marcar pontos",
  pausada: "Retomar a partida",
  em_revisao: "Ver o pedido de correção",
  finalizada: "Ver a partida",
};

interface Props {
  href: string;
  partida: PartidaChave;
  estado: EstadoPartida;
  modalidade: string;
  categoria: string;
  agenda?: { horario?: string | null; quadra?: string | null };
  responsavel?: string;
}

/** Um jogo na lista do Controle de Partidas: lugar e hora no alto, placar grande e a próxima ação no pé. */
export function CartaoControle({ href, partida: p, estado, modalidade, categoria, agenda, responsavel }: Props) {
  const rolando = estado === "em_andamento" || estado === "pausada";
  const acabou = estado === "finalizada" || estado === "em_revisao";
  return (
    <Link
      href={href}
      className={cx(
        "cartao flex h-full flex-col gap-3 p-4 hover:bg-nevoa",
        estado === "em_andamento" && "ring-2 ring-verde-escuro",
        estado === "pausada" && "ring-2 ring-amarelo-profundo",
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate text-base font-bold text-marinho">{[agenda?.quadra, agenda?.horario].filter(Boolean).join(" · ") || "Sem hora e lugar"}</span>
          <span className="block text-xs font-semibold text-tinta-3 [overflow-wrap:anywhere]">
            {modalidade} · {categoria} · {p.rotulo}
          </span>
        </span>
        <span className={cx("shrink-0 rounded-full px-3 py-1 text-xs font-bold", CLASSE_ESTADO_PARTIDA[estado])}>{ROTULO_ESTADO_PARTIDA[estado]}</span>
      </span>

      <span className="flex flex-col divide-y divide-marinho/10 rounded-xl bg-nevoa px-3">
        {(["a", "b"] as const).map((lado) => {
          const venceu = acabou && p.vencedor === lado;
          return (
            <span key={lado} className="flex min-h-12 items-center justify-between gap-3 py-1">
              <span className={cx("flex min-w-0 items-center gap-2 text-base text-marinho", acabou && p.vencedor && !venceu ? "font-medium" : "font-bold")}>
                <span className="truncate">{p[lado].nome}</span>
                {venceu && (
                  <span className="shrink-0 text-amarelo-profundo">
                    <Icone nome="trofeu" tamanho={18} />
                    <span className="sr-only">venceu</span>
                  </span>
                )}
              </span>
              {p.placar && (
                <span className={cx("shrink-0 font-bold leading-none tabular-nums text-marinho", rolando ? "text-4xl" : "text-2xl")}>
                  {numerosDoPlacar(p.placar)[lado]}
                  {p.placar.penaltis && <span className="ml-1 text-sm">({p.placar.penaltis[lado]})</span>}
                </span>
              )}
            </span>
          );
        })}
      </span>

      {p.placar && resumoDosSets(p.placar) && <span className="-mt-1 text-sm font-semibold tabular-nums text-tinta-2">{resumoDosSets(p.placar)}</span>}

      <span className="mt-auto flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs text-tinta-2">{rolando && responsavel ? `Com ${responsavel}` : ""}</span>
        <span
          className={cx(
            "inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-4 text-sm font-bold",
            rolando ? "bg-marinho text-white" : "border border-marinho/25 text-marinho",
          )}
        >
          {ACAO[estado]} <span aria-hidden>→</span>
        </span>
      </span>
    </Link>
  );
}

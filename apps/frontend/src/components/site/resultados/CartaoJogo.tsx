import { cx } from "@/lib/estilos";
import { diaDaSemana } from "@/lib/portal";
import { vencedor } from "@/lib/tabela";
import type { Jogo } from "@/lib/tipos";

const diasCurtos = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "sáb, 03/10" a partir de "AAAA-MM-DD", sem Date (sem fuso). */
export function dataDoJogo(iso: string) {
  const [, mes, dia] = iso.split("-");
  return `${diasCurtos[diaDaSemana(iso)]}, ${dia}/${mes}`;
}

/** Um jogo: data, horário e local em cima; mandante, placar e visitante embaixo. Quem venceu fica em destaque. */
export function CartaoJogo({ jogo, rotulo, destaque = false }: { jogo: Jogo; rotulo?: string; destaque?: boolean }) {
  const ganhou = vencedor(jogo);
  const temPlacar = jogo.golsMandante !== undefined && jogo.golsVisitante !== undefined;
  const lados = [
    { equipe: jogo.mandante, gols: jogo.golsMandante, penaltis: jogo.penaltis?.mandante },
    { equipe: jogo.visitante, gols: jogo.golsVisitante, penaltis: jogo.penaltis?.visitante },
  ];

  return (
    <article className={cx("rounded-md border bg-white", destaque ? "border-amarelo shadow-[0_0_0_3px_rgba(255,213,0,0.25)]" : "border-linha")}>
      <p className="flex flex-wrap items-center gap-x-2 border-b border-linha px-4 py-2 text-xs text-tinta-3">
        {rotulo && <span className="font-bold text-marinho">{rotulo}</span>}
        <span>
          {dataDoJogo(jogo.dataISO)} às {jogo.horario}
        </span>
        <span className="truncate">{jogo.local}</span>
      </p>
      <ul className="flex flex-col gap-1 px-4 py-3">
        {lados.map((l) => {
          const venceu = ganhou === l.equipe;
          return (
            <li key={l.equipe} className="flex items-center justify-between gap-3">
              <span className={cx("min-w-0 truncate", venceu ? "font-bold text-marinho" : "text-tinta-2")}>{l.equipe}</span>
              <span className="flex shrink-0 items-baseline gap-1.5">
                {l.penaltis !== undefined && <span className="text-xs text-tinta-3">({l.penaltis})</span>}
                <span className={cx("w-6 text-right font-placar text-2xl font-bold tabular-nums", venceu ? "text-marinho" : "text-tinta-3")}>
                  {temPlacar ? l.gols : "–"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {jogo.penaltis && (
        <p className="border-t border-linha px-4 py-2 text-xs text-tinta-3">
          Decidido nos pênaltis: {jogo.penaltis.mandante} a {jogo.penaltis.visitante}
        </p>
      )}
    </article>
  );
}

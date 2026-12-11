import { cx } from "@/lib/estilos";
import type { Resultado } from "@/lib/tipos";

/** Classificação final em tabela simples, para modalidades sem jogos (surf, corrida). Os três primeiros ganham a cor da medalha. */
const medalhas = ["bg-amarelo text-marinho", "bg-[#d9dee5] text-marinho", "bg-[#eab387] text-marinho"];

export function ClassificacaoFinal({ classificacao }: { classificacao: Resultado["classificacao"] }) {
  const ordenada = [...classificacao].sort((a, b) => a.posicao - b.posicao);
  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-placar text-3xl font-bold text-marinho">Classificação final</h3>
      <div className="overflow-hidden rounded-md border border-linha bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-linha bg-nevoa text-xs font-semibold text-tinta-3">
              <th scope="col" className="w-20 px-4 py-2.5 text-left">
                Posição
              </th>
              <th scope="col" className="px-4 py-2.5 text-left">
                Nome
              </th>
            </tr>
          </thead>
          <tbody>
            {ordenada.map((c) => (
              <tr key={c.posicao} className="border-b border-linha last:border-b-0">
                <td className="px-4 py-3">
                  <span
                    className={cx(
                      "flex h-8 w-8 items-center justify-center rounded-full font-placar text-base font-bold tabular-nums",
                      medalhas[c.posicao - 1] ?? "bg-nevoa text-tinta-3",
                    )}
                  >
                    {c.posicao}º
                  </span>
                </td>
                <th scope="row" className="px-4 py-3 text-left font-semibold text-tinta">
                  {c.nome}
                </th>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

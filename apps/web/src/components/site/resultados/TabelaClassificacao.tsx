import { cx } from "@/lib/estilos";
import { calcularTabela, type ResultadoJogo } from "@/lib/tabela";
import type { Grupo } from "@/lib/tipos";

const colunas = [
  { chave: "pontos", sigla: "P", nome: "Pontos" },
  { chave: "jogos", sigla: "J", nome: "Jogos" },
  { chave: "vitorias", sigla: "V", nome: "Vitórias" },
  { chave: "empates", sigla: "E", nome: "Empates" },
  { chave: "derrotas", sigla: "D", nome: "Derrotas" },
  { chave: "golsPro", sigla: "GP", nome: "Gols pró" },
  { chave: "golsContra", sigla: "GC", nome: "Gols contra" },
  { chave: "saldo", sigla: "SG", nome: "Saldo de gols" },
  { chave: "aproveitamento", sigla: "%", nome: "Aproveitamento" },
] as const;

const resultadoJogo: Record<ResultadoJogo, { classe: string; nome: string }> = {
  V: { classe: "bg-verde-escuro", nome: "vitória" },
  E: { classe: "bg-[#8a8f98]", nome: "empate" },
  D: { classe: "bg-pink-escuro", nome: "derrota" },
};

/** Tabela de classificação de um grupo, calculada a partir dos jogos. No celular rola na horizontal com a equipe fixa. */
export function TabelaClassificacao({ grupo, mostrarNome }: { grupo: Grupo; mostrarNome: boolean }) {
  const tabela = calcularTabela(grupo.equipes, grupo.jogos);

  return (
    <div className="flex flex-col gap-2">
      {mostrarNome && <h4 className="font-placar text-xl font-bold text-marinho">{grupo.nome}</h4>}
      <div tabIndex={0} role="region" aria-label={`Classificação: ${grupo.nome}`} className="relative overflow-x-auto rounded-md border border-linha bg-white">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <caption className="sr-only">
            Classificação do {grupo.nome}. Os {grupo.classificados} primeiros seguem para o mata-mata.
          </caption>
          <thead>
            <tr className="border-b border-linha bg-nevoa text-xs font-semibold text-tinta-3">
              <th scope="col" className="sticky left-0 z-10 bg-nevoa px-3 py-2.5 text-left">
                Equipe
              </th>
              {colunas.map((c) => (
                <th key={c.chave} scope="col" className={cx("px-2 py-2.5 text-center", c.chave === "pontos" && "text-marinho")}>
                  <abbr title={c.nome} className="no-underline">
                    {c.sigla}
                  </abbr>
                </th>
              ))}
              <th scope="col" className="px-3 py-2.5 text-left">
                Últimos jogos
              </th>
            </tr>
          </thead>
          <tbody>
            {tabela.map((l) => {
              const classificado = l.posicao <= grupo.classificados;
              return (
                <tr key={l.equipe} className="border-b border-linha last:border-b-0 hover:bg-nevoa/60">
                  <th scope="row" className="sticky left-0 z-10 bg-white px-0 py-0 text-left font-normal">
                    <span className={cx("flex items-center gap-3 border-l-4 py-2.5 pl-3 pr-3", classificado ? "border-verde" : "border-transparent")}>
                      <span className={cx("w-5 text-right font-placar text-lg font-bold tabular-nums", classificado ? "text-verde-escuro" : "text-tinta-3")}>
                        {l.posicao}
                      </span>
                      <span className="whitespace-nowrap font-semibold text-tinta">{l.equipe}</span>
                    </span>
                  </th>
                  {colunas.map((c) => (
                    <td
                      key={c.chave}
                      className={cx("px-2 py-2.5 text-center tabular-nums", c.chave === "pontos" ? "font-placar text-lg font-bold text-marinho" : "text-tinta-2")}
                    >
                      {c.chave === "saldo" && l.saldo > 0 ? `+${l.saldo}` : l[c.chave]}
                    </td>
                  ))}
                  <td className="px-3 py-2.5">
                    <span className="flex gap-1">
                      {l.ultimos.map((r, i) => (
                        <span key={i} className={cx("h-3 w-3 rounded-full", resultadoJogo[r].classe)} title={resultadoJogo[r].nome}>
                          <span className="sr-only">{resultadoJogo[r].nome}</span>
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Legenda das cores da tabela. */
export function LegendaTabela() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-tinta-3">
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-1 rounded-full bg-verde" /> Classificado para o mata-mata
      </li>
      {(["V", "E", "D"] as const).map((r) => (
        <li key={r} className="flex items-center gap-1.5">
          <span aria-hidden className={cx("h-2.5 w-2.5 rounded-full", resultadoJogo[r].classe)} />
          {resultadoJogo[r].nome[0].toUpperCase() + resultadoJogo[r].nome.slice(1)}
        </li>
      ))}
    </ul>
  );
}

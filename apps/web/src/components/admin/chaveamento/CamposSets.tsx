"use client";

import { contarSets, placarDeSets, setsParaVencer, validarSets, type Placar, type PontosSet, type RegrasSets } from "@festival-de-verao/shared-types";

export type TextoSets = { a: string; b: string }[];

export const textoDosSets = (sets: PontosSet[] | undefined): TextoSets => (sets ?? []).map((s) => ({ a: String(s.a), b: String(s.b) }));

const inteiro = (v: string) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 999;

/** O placar final que os campos formam; null enquanto falta set ou algum não fecha. */
export function placarDosCampos(regras: RegrasSets, texto: TextoSets): Placar | null {
  const preenchidos = texto.filter((s) => s && (s.a !== "" || s.b !== ""));
  if (!preenchidos.every((s) => inteiro(s.a) && inteiro(s.b))) return null;
  const placar = placarDeSets(
    regras,
    preenchidos.map((s) => ({ a: Number(s.a), b: Number(s.b) })),
  );
  return validarSets(regras, placar).length ? null : placar;
}

/** Uma linha de pontos por set, para lançar o resultado direto ou corrigir. */
export function CamposSets({
  regras,
  nomes,
  valor,
  mudar,
}: {
  regras: RegrasSets;
  nomes: { a: string; b: string };
  valor: TextoSets;
  mudar: (valor: TextoSets) => void;
}) {
  // Mostra os sets mínimos para vencer e vai abrindo os outros conforme a partida se alonga.
  const feitos = valor.filter((s) => s && inteiro(s.a) && inteiro(s.b)).map((s) => ({ a: Number(s.a), b: Number(s.b) }));
  const vencidos = contarSets(regras, feitos);
  const precisa = setsParaVencer(regras);
  const decidida = Math.max(vencidos.a, vencidos.b) >= precisa;
  const linhas = Math.min(regras.melhorDe, Math.max(precisa, decidida ? valor.length : feitos.length + 1));

  function escrever(i: number, lado: "a" | "b", texto: string) {
    const novo = Array.from({ length: linhas }, (_, j) => valor[j] ?? { a: "", b: "" });
    novo[i] = { ...novo[i], [lado]: texto };
    mudar(novo);
  }

  return (
    <div className="flex flex-col gap-1.5">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-12 text-xs font-semibold text-tinta-3">{i + 1}º set</span>
          {(["a", "b"] as const).map((lado) => (
            <input
              key={lado}
              aria-label={`${i + 1}º set, ${nomes[lado]}`}
              inputMode="numeric"
              className="campo w-20 text-center font-bold"
              value={valor[i]?.[lado] ?? ""}
              onChange={(e) => escrever(i, lado, e.target.value)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

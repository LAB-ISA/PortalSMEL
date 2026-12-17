"use client";

import { MODELOS_SETS, textoDasRegras, validarRegrasSets, type RegrasSets } from "@festival-de-verao/shared-types";
import { useState } from "react";
import { botao } from "@/lib/estilos";

const iguais = (x: RegrasSets, y: RegrasSets) => JSON.stringify(x) === JSON.stringify(y);

/** Pontos corridos ou sets, com os números que o regulamento da categoria pede. */
export function FormaDeDisputa({
  regras,
  travado,
  ocupado,
  salvar,
}: {
  regras: RegrasSets | null;
  travado: boolean;
  ocupado: boolean;
  salvar: (regras: RegrasSets | null) => void;
}) {
  const [rascunho, setRascunho] = useState<RegrasSets | null>(regras);
  const erros = rascunho ? validarRegrasSets(rascunho) : [];
  const modelo = !rascunho ? "corridos" : (MODELOS_SETS.find((m) => iguais(m.regras, rascunho))?.id ?? "outro");
  const mudou = JSON.stringify(rascunho) !== JSON.stringify(regras);

  function escolher(id: string) {
    if (id === "corridos") setRascunho(null);
    else setRascunho(MODELOS_SETS.find((m) => m.id === id)?.regras ?? rascunho);
  }
  const numero = (campo: "pontos" | "pontosDecisivo", rotulo: string) => (
    <label className="flex flex-col gap-1.5">
      <span className="rotulo">{rotulo}</span>
      <input
        type="number"
        min={1}
        max={99}
        className="campo"
        value={rascunho?.[campo] || ""}
        // O teto só faz sentido junto dos pontos do modelo: mudando os pontos, ele sai.
        onChange={(e) => rascunho && setRascunho({ ...rascunho, [campo]: Number(e.target.value), teto: null })}
      />
    </label>
  );

  return (
    <section aria-labelledby="titulo-disputa" className="cartao flex flex-col gap-3 p-4 sm:p-5">
      <h2 id="titulo-disputa" className="text-lg font-bold text-marinho">
        Forma de disputa
      </h2>
      {travado ? (
        <p className="text-sm text-tinta-2">{textoDasRegras(regras)}. Não muda depois do primeiro placar.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1.5">
              <span className="rotulo">Como se joga</span>
              <select className="campo" value={modelo} onChange={(e) => escolher(e.target.value)}>
                <option value="corridos">Pontos corridos</option>
                {MODELOS_SETS.map((m) => (
                  <option key={m.id} value={m.id}>
                    Sets: {m.rotulo}
                  </option>
                ))}
                {modelo === "outro" && <option value="outro">Sets: ajustado</option>}
              </select>
            </label>
            {rascunho && (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className="rotulo">Sets</span>
                  <select className="campo" value={rascunho.melhorDe} onChange={(e) => setRascunho({ ...rascunho, melhorDe: Number(e.target.value) })}>
                    <option value={1}>Set único</option>
                    <option value={3}>Melhor de 3</option>
                    <option value={5}>Melhor de 5</option>
                  </select>
                </label>
                {numero("pontos", "Pontos por set")}
                {rascunho.melhorDe > 1 && numero("pontosDecisivo", "Pontos no decisivo")}
              </>
            )}
          </div>
          <p className="text-sm text-tinta-2">{textoDasRegras(rascunho)}. Confira com o regulamento antes de começar os jogos.</p>
          {erros.map((e) => (
            <p key={e} className="text-sm text-pink-profundo">
              {e}
            </p>
          ))}
          {mudou && (
            <button type="button" className={`${botao("principal", "sm")} self-start`} disabled={ocupado || erros.length > 0} onClick={() => salvar(rascunho)}>
              Salvar forma de disputa
            </button>
          )}
        </>
      )}
    </section>
  );
}

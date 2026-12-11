"use client";

import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { filtrarProjetos, locaisDosProjetos } from "@/lib/portal";
import type { Projeto } from "@/lib/tipos";

/** Lista de projetos e escolinhas com filtro por texto, local das turmas e matrícula aberta. */
export function FiltroProjetos({ projetos }: { projetos: Projeto[] }) {
  const [termo, setTermo] = useState("");
  const [local, setLocal] = useState("");
  const [soAbertas, setSoAbertas] = useState(false);
  const locais = locaisDosProjetos(projetos);
  const achados = filtrarProjetos(projetos, { termo, local: local || undefined, soAbertas });
  const filtrando = Boolean(termo.trim() || local || soAbertas);

  const limpar = () => {
    setTermo("");
    setLocal("");
    setSoAbertas(false);
  };

  return (
    <section aria-labelledby="titulo-projetos" className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-16 pt-4 sm:px-6">
      <h2 id="titulo-projetos" className="mb-2 border-b-2 border-marinho pb-3 text-3xl font-bold text-marinho">
        Todos os projetos
      </h2>
      <div role="search" className="grid gap-4 rounded-md border border-linha bg-white p-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-2">
          <label htmlFor="filtro-texto" className="text-sm font-semibold text-marinho">
            Buscar
          </label>
          <span className="relative">
            <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-3" />
            <input
              id="filtro-texto"
              type="search"
              className="campo pl-10"
              placeholder="Ex.: surf, crianças, 60 anos"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
            />
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="filtro-local" className="text-sm font-semibold text-marinho">
            Local
          </label>
          <select id="filtro-local" className="campo" value={local} onChange={(e) => setLocal(e.target.value)}>
            <option value="">Todos os locais</option>
            {locais.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-marinho">
          <input type="checkbox" className="h-5 w-5 accent-verde-escuro" checked={soAbertas} onChange={(e) => setSoAbertas(e.target.checked)} />
          Só com matrícula aberta
        </label>
      </div>

      <p aria-live="polite" className="text-sm text-tinta-3">
        {filtrando ? `${achados.length} ${achados.length === 1 ? "projeto encontrado" : "projetos encontrados"}` : ""}
      </p>

      {achados.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-md border border-linha bg-white p-6">
          <p className="font-semibold text-marinho">Nenhum projeto com esses filtros.</p>
          <button type="button" onClick={limpar} className="font-semibold text-azul hover:underline">
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {achados.map((p) => {
            const abertas = p.turmas.some((t) => t.matriculasAbertas);
            return (
              <Link
                key={p.slug}
                href={`/projetos/${p.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-marinho/5 bg-white shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] focus-visible:-translate-y-1 focus-visible:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
              >
                <span className="relative">
                  <Foto src={p.imagem ?? undefined} icone={p.icone} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/10]" />
                  <span className="absolute bottom-0 left-5 flex h-12 w-12 translate-y-1/2 items-center justify-center rounded-md bg-verde-escuro text-white ring-4 ring-white">
                    <Icone nome={p.icone} tamanho={24} />
                  </span>
                </span>
                <span className="flex flex-1 flex-col gap-3 p-5 pt-9">
                  <span className="font-placar text-3xl font-bold leading-none text-marinho group-hover:underline">{p.nome}</span>
                  <span className="text-sm font-semibold text-azul-escuro">{p.publico}</span>
                  <span className="text-sm text-tinta-2">{p.resumo}</span>
                  <span className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-sm">
                    <span className="rounded-sm bg-nevoa px-2 py-0.5 font-semibold text-tinta-2">
                      {p.turmas.length} {p.turmas.length === 1 ? "turma" : "turmas"}
                    </span>
                    {abertas && <span className="rounded-sm bg-verde-claro px-2 py-0.5 font-bold text-verde-escuro">Matrículas abertas</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

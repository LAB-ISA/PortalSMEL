"use client";

import { useMemo, useState } from "react";
import { CardModalidadeFestival } from "./CardModalidadeFestival";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Formato, Modalidade } from "@/lib/tipos";

const filtros: { id: "todas" | Formato; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "individual", rotulo: "Individual" },
  { id: "dupla", rotulo: "Dupla" },
  { id: "equipe", rotulo: "Equipe" },
];

/** Lista de modalidades no visual do Festival (só na página do Festival). */
export function ListaModalidadesFestival({ modalidades }: { modalidades: Modalidade[] }) {
  const [formato, setFormato] = useState<"todas" | Formato>("todas");
  const [busca, setBusca] = useState("");
  const [soComVagas, setSoComVagas] = useState(false);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return modalidades.filter((m) => {
      if (formato !== "todas" && m.formato !== formato) return false;
      if (termo && !m.nome.toLowerCase().includes(termo) && !m.local.toLowerCase().includes(termo)) return false;
      if (soComVagas && !m.categorias.some((c) => c.inscritos < c.vagas)) return false;
      return true;
    });
  }, [modalidades, formato, busca, soComVagas]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-2xl bg-areia p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filtrar por formato" className="flex flex-wrap gap-2">
          {filtros.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormato(f.id)}
              aria-pressed={formato === f.id}
              className={cx(
                "min-h-11 rounded-full border-2 border-tinta px-4 text-sm font-bold",
                formato === f.id ? "bg-tinta text-white" : "bg-white text-tinta hover:bg-areia-2",
              )}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={soComVagas} onChange={(e) => setSoComVagas(e.target.checked)} className="h-5 w-5 accent-pink-escuro" />
            Só com vagas
          </label>
          <div className="relative sm:w-72">
            <label htmlFor="busca-modalidade" className="sr-only">
              Buscar modalidade
            </label>
            <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-3" />
            <input
              id="busca-modalidade"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou praia"
              className="campo pl-10"
            />
          </div>
        </div>
      </div>

      <p className="text-sm text-tinta-3" aria-live="polite">
        {lista.length} {lista.length === 1 ? "modalidade encontrada" : "modalidades encontradas"}
      </p>

      {lista.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {lista.map((m) => (
            <CardModalidadeFestival key={m.id} modalidade={m} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-borda p-10 text-center">
          <Icone nome="busca" tamanho={32} className="text-tinta-3" />
          <p className="font-bold">Nenhuma modalidade com esses filtros.</p>
          <button
            type="button"
            onClick={() => {
              setFormato("todas");
              setBusca("");
              setSoComVagas(false);
            }}
            className="font-bold text-pink-escuro underline"
          >
            Limpar filtros
          </button>
        </div>
      )}
    </div>
  );
}

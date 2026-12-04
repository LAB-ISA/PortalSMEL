"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { buscarNoticias } from "@/lib/portal";
import type { Noticia } from "@/lib/tipos";
import { ListaNoticias } from "./ListaNoticias";

/** Campo de busca acima da lista de notícias (procura no título e no resumo, sem diferenciar acento). */
export function BuscaNoticias({ noticias }: { noticias: Noticia[] }) {
  const [termo, setTermo] = useState("");
  const achadas = buscarNoticias(noticias, termo);

  return (
    <div className="flex flex-col gap-6">
      <div role="search" className="flex flex-col gap-2">
        <label htmlFor="busca-noticias" className="text-sm font-semibold text-marinho">
          Buscar notícias
        </label>
        <span className="relative">
          <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-3" />
          <input
            id="busca-noticias"
            type="search"
            className="campo pl-10"
            placeholder="Ex.: futevôlei, inscrições, escolinha"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
          />
        </span>
        <p aria-live="polite" className="text-sm text-tinta-3">
          {termo.trim() ? `${achadas.length} ${achadas.length === 1 ? "notícia encontrada" : "notícias encontradas"}` : ""}
        </p>
      </div>
      {achadas.length === 0 && termo.trim() ? (
        <div className="flex flex-col items-start gap-3 rounded-md border border-linha bg-white p-6">
          <p className="font-semibold text-marinho">Nenhuma notícia com “{termo.trim()}”.</p>
          <button type="button" onClick={() => setTermo("")} className="font-semibold text-azul hover:underline">
            Limpar busca
          </button>
        </div>
      ) : (
        <ListaNoticias noticias={achadas} />
      )}
    </div>
  );
}

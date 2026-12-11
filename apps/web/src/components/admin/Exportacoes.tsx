"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";

export interface CategoriaExportacao {
  id: string;
  rotulo: string;
}

export function Exportacoes({
  evento,
  categorias,
}: {
  evento: string;
  categorias: CategoriaExportacao[];
}) {
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? "");

  if (categorias.length === 0) return null;

  const urlCsv = `/admin/arquivos/exportar/${encodeURIComponent(categoriaId)}`;

  return (
    <>
      <section
        aria-labelledby="titulo-exportar-evento"
        className="flex flex-col gap-4 cartao p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="titulo-exportar-evento" className="text-lg font-bold">
            Planilha do evento inteiro
          </h2>
          <p className="text-sm text-tinta-3">
            Todas as categorias num arquivo só, com as colunas Modalidade e
            Categoria na frente (CSV, abre direto no Excel).
          </p>
        </div>
        <a
          href={`/admin/arquivos/exportar-evento/${encodeURIComponent(evento)}`}
          className={botao("principal", "sm")}
        >
          <Icone nome="baixar" tamanho={16} /> Baixar planilha do evento
        </a>
      </section>
      <section
        aria-labelledby="titulo-exportar"
        className="flex flex-col gap-4 cartao p-5"
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="titulo-exportar" className="text-lg font-bold">
            Exportar lista da categoria
          </h2>
          <p className="text-sm text-tinta-3">
            Gera a lista real de inscrições ativas e fila de espera da categoria
            em CSV (1 linha por atleta integrante, UTF-8, abre direto no Excel).
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1">
            <label
              htmlFor="exportar-categoria"
              className="text-xs font-semibold text-tinta-3"
            >
              Categoria
            </label>
            <select
              id="exportar-categoria"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              className="campo min-h-11 py-2 text-sm"
            >
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.rotulo}
                </option>
              ))}
            </select>
          </div>
          <a href={urlCsv} className={botao("principal", "sm")}>
            <Icone nome="baixar" tamanho={16} /> Baixar CSV
          </a>
        </div>
      </section>
    </>
  );
}

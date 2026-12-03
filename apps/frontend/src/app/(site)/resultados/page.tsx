import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { eventos, resultadosDoEvento } from "@/lib/dados";

export const metadata: Metadata = { title: "Resultados" };

export default function PaginaResultados() {
  const comResultados = eventos
    .filter((e) => e.situacao === "encerrado" && resultadosDoEvento(e.slug).length > 0)
    .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));

  return (
    <>
      <TopoPagina titulo="Resultados" subtitulo="Classificação dos eventos já realizados." trilha={[{ href: "/", rotulo: "Início" }]} />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {comResultados.length === 0 ? (
          <p className="rounded-2xl bg-areia p-5 text-sm text-tinta-2">Ainda não há resultados publicados.</p>
        ) : (
          <ul className="flex flex-col overflow-hidden rounded-2xl border border-linha bg-white">
            {comResultados.map((e) => (
              <li key={e.slug} className="border-b border-linha last:border-b-0">
                <Link href={`/resultados/${e.slug}`} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-azul-claro/50">
                  <span className="flex flex-col">
                    <span className="font-semibold text-tinta">
                      {e.nome} {e.edicao}
                    </span>
                    <span className="text-sm text-tinta-3">{e.periodo}</span>
                  </span>
                  <Icone nome="seta" tamanho={18} className="text-azul" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

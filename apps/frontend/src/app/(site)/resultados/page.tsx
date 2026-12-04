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
      <TopoPagina
        titulo="Resultados"
        subtitulo="Classificação dos eventos já realizados."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem="/fotos/resultados-bodysurf.webp"
        onda
      />
      <section aria-labelledby="titulo-resultados" className="mx-auto max-w-3xl px-4 pb-16 pt-4 sm:px-6">
        <h2 id="titulo-resultados" className="mb-8 border-b-2 border-marinho pb-3 text-3xl font-bold text-marinho">
          Eventos encerrados
        </h2>
        {comResultados.length === 0 ? (
          <p className="rounded-md bg-nevoa p-5 text-sm text-tinta-2">Ainda não há resultados publicados.</p>
        ) : (
          <ul className="flex flex-col overflow-hidden rounded-2xl border border-marinho/5 bg-white shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)]">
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
      </section>
    </>
  );
}

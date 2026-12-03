import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { projetos } from "@/lib/dados";

export const metadata: Metadata = { title: "Projetos e escolinhas" };

export default function PaginaProjetos() {
  return (
    <>
      <TopoPagina
        titulo="Projetos e escolinhas"
        subtitulo="Atividades esportivas contínuas da Secretaria, gratuitas, com matrícula pelo portal."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        {projetos.map((p) => {
          const abertas = p.turmas.some((t) => t.matriculasAbertas);
          return (
            <Link
              key={p.slug}
              href={`/projetos/${p.slug}`}
              className="group flex flex-col gap-3 rounded-2xl border border-linha bg-white p-5 transition-shadow hover:shadow-[0_10px_30px_rgba(31,79,134,0.14)]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-verde-claro text-verde-escuro">
                <Icone nome={p.icone} tamanho={26} />
              </span>
              <span className="text-xl font-bold text-tinta">{p.nome}</span>
              <span className="text-sm font-semibold text-azul-escuro">{p.publico}</span>
              <span className="text-sm text-tinta-2">{p.resumo}</span>
              <span className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-sm">
                <span className="rounded-full bg-areia px-2.5 py-1 font-semibold text-tinta-2">
                  {p.turmas.length} {p.turmas.length === 1 ? "turma" : "turmas"}
                </span>
                {abertas && <span className="rounded-full bg-verde-claro px-2.5 py-1 font-bold text-verde-escuro">Matrículas abertas</span>}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}

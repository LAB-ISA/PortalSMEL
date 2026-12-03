import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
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
              className="group flex flex-col overflow-hidden rounded-md border border-linha bg-white transition-colors hover:border-marinho"
            >
              <span className="relative">
                <Foto src={p.imagem} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/10]" />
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
    </>
  );
}

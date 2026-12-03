import type { Metadata } from "next";
import { CardEvento } from "@/components/site/eventos/CardEvento";
import { TopoPagina } from "@/components/ui/Topo";
import { eventos } from "@/lib/dados";
import { ordenarEventos } from "@/lib/portal";
import type { SituacaoEvento } from "@/lib/tipos";

export const metadata: Metadata = { title: "Eventos" };

const grupos: { situacao: SituacaoEvento; titulo: string }[] = [
  { situacao: "aberto", titulo: "Inscrições abertas" },
  { situacao: "em_breve", titulo: "Em breve" },
  { situacao: "encerrado", titulo: "Encerrados" },
];

export default function PaginaEventos() {
  const ordenados = ordenarEventos(eventos);

  return (
    <>
      <TopoPagina
        titulo="Eventos"
        subtitulo="Competições e eventos esportivos da Secretaria de Esporte e Lazer. A inscrição é feita aqui no portal."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6">
        {grupos.map((g) => {
          const lista = ordenados.filter((e) => e.situacao === g.situacao);
          if (lista.length === 0) return null;
          return (
            <section key={g.situacao} aria-labelledby={`grupo-${g.situacao}`} className="flex flex-col gap-4">
              <h2 id={`grupo-${g.situacao}`} className="text-2xl font-bold text-azul-escuro">
                {g.titulo}
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {lista.map((e) => (
                  <CardEvento key={e.slug} evento={e} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

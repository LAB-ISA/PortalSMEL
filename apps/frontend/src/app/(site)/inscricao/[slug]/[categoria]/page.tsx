import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioInscricao } from "@/components/site/FormularioInscricao";
import { TopoFestival } from "@/components/site/eventos/TopoFestival";
import { buscarCategoria, meusDocumentos, modalidades, participante } from "@/lib/dados";
import { hrefModalidade } from "@/lib/portal";

export function generateStaticParams() {
  return modalidades.filter((m) => m.situacao === "aberta").flatMap((m) => m.categorias.map((c) => ({ slug: m.slug, categoria: c.id })));
}

export const metadata: Metadata = { title: "Inscrição" };

export default async function PaginaInscricao({ params }: PageProps<"/inscricao/[slug]/[categoria]">) {
  const { slug, categoria } = await params;
  const achado = buscarCategoria(slug, categoria);
  if (!achado) notFound();
  const { modalidade, categoria: cat } = achado;
  const aprovados = meusDocumentos.filter((d) => d.status === "aprovado").map((d) => d.tipo);

  return (
    // A inscrição (por enquanto só do Festival) segue o visual do Festival.
    <div className="tema-festival">
      <TopoFestival
        titulo={cat.inscritos >= cat.vagas ? "Lista de espera" : "Inscrição"}
        subtitulo={`${modalidade.nome}, categoria ${cat.nome}`}
        trilha={[
          { href: "/eventos", rotulo: "Eventos" },
          { href: `/eventos/${modalidade.eventoSlug}`, rotulo: "Festival de Verão" },
          { href: hrefModalidade(modalidade), rotulo: modalidade.nome },
        ]}
      />
      <FormularioInscricao modalidade={modalidade} categoria={cat} participante={participante} documentosAprovados={aprovados} />
    </div>
  );
}

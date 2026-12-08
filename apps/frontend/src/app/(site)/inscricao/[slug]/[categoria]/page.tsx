import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FormularioInscricao } from "@/components/site/FormularioInscricao";
import { TopoFestival } from "@/components/site/eventos/TopoFestival";
import { buscarModalidade } from "@/lib/api/conteudo";
import { meusDocumentos, participante } from "@/lib/dados";
import { hrefModalidade, SLUG_FESTIVAL } from "@/lib/portal";

export const metadata: Metadata = { title: "Inscrição" };

export default async function PaginaInscricao({ params }: PageProps<"/inscricao/[slug]/[categoria]">) {
  await connection();
  const { slug, categoria } = await params;
  // Modalidade e categoria reais do Festival; o envio da inscrição ainda é de exemplo (etapa 3).
  const modalidade = await buscarModalidade(SLUG_FESTIVAL, slug);
  const cat = modalidade?.categorias.find((c) => c.id === categoria);
  if (!modalidade || !cat) notFound();
  const aprovados = meusDocumentos.filter((d) => d.status === "aprovado").map((d) => d.tipo);

  return (
    // A inscrição (por enquanto só do Festival) segue o visual do Festival.
    <div className="tema-festival">
      <TopoFestival
        titulo={cat.inscritos >= cat.vagas ? "Lista de espera" : "Inscrição"}
        subtitulo={`${modalidade.nome}, categoria ${cat.nome}`}
        modalidade={modalidade}
        voltas={[{ href: hrefModalidade(modalidade), rotulo: modalidade.nome }]}
      />
      <FormularioInscricao modalidade={modalidade} categoria={cat} participante={participante} documentosAprovados={aprovados} />
    </div>
  );
}

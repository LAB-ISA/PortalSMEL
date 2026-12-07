import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PaginaEvento } from "@/components/site/eventos/PaginaEvento";
import { PaginaFestival } from "@/components/site/eventos/PaginaFestival";
import { buscarEventoPorSlug, buscarResultados } from "@/lib/api/conteudo";
import { SLUG_FESTIVAL } from "@/lib/portal";

export async function generateMetadata({ params }: PageProps<"/eventos/[evento]">): Promise<Metadata> {
  await connection();
  const { evento } = await params;
  const e = await buscarEventoPorSlug(evento);
  return { title: e ? `${e.nome} ${e.edicao}` : "Evento" };
}

export default async function PaginaDoEvento({ params }: PageProps<"/eventos/[evento]">) {
  await connection();
  const { evento: slug } = await params;
  const evento = await buscarEventoPorSlug(slug);
  if (!evento) notFound();

  // O Festival tem página própria, com a identidade dele; os demais usam a página padrão.
  if (evento.slug === SLUG_FESTIVAL) return <PaginaFestival evento={evento} />;
  const resultados = evento.situacao === "encerrado" ? await buscarResultados(evento.slug) : [];
  return <PaginaEvento evento={evento} totalResultados={resultados.length} />;
}

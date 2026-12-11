import type { Metadata } from "next";
import { origemDoSite } from "@/lib/api/origem";
import { metadadosCompartilhar } from "@/lib/compartilhar";
import { FOTO_PADRAO } from "@/lib/fotos";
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
  if (!e) return { title: "Evento" };
  return metadadosCompartilhar(
    { titulo: `${e.nome} ${e.edicao}`, descricao: e.resumo, imagem: e.imagem ?? FOTO_PADRAO.eventos, caminho: `/eventos/${e.slug}` },
    await origemDoSite(),
  );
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

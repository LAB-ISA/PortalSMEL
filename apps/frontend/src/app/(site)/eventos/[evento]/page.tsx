import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaginaEvento } from "@/components/site/eventos/PaginaEvento";
import { PaginaFestival } from "@/components/site/eventos/PaginaFestival";
import { eventos, festival } from "@/lib/dados";
import { buscarEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.map((e) => ({ evento: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/eventos/[evento]">): Promise<Metadata> {
  const { evento } = await params;
  const e = buscarEvento(eventos, evento);
  return { title: e ? `${e.nome} ${e.edicao}` : "Evento" };
}

export default async function PaginaDoEvento({ params }: PageProps<"/eventos/[evento]">) {
  const { evento: slug } = await params;
  const evento = buscarEvento(eventos, slug);
  if (!evento) notFound();

  // O Festival tem página própria, com a identidade dele; os demais usam a página padrão.
  return evento.slug === festival.slug ? <PaginaFestival /> : <PaginaEvento evento={evento} />;
}

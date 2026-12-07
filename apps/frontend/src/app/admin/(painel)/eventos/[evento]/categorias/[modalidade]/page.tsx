import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GestaoCategorias } from "@/components/admin/GestaoCategorias";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { eventos } from "@/lib/dados";
import { buscarModalidadeDoEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.flatMap((e) => e.modalidades.map((m) => ({ evento: e.slug, modalidade: m.slug })));
}

async function carregar(params: PageProps<"/admin/eventos/[evento]/categorias/[modalidade]">["params"]) {
  const { modalidade } = await params;
  const area = await eventoDaRota(params);
  const m = buscarModalidadeDoEvento(area.evento, modalidade);
  if (!m) notFound();
  return { ...area, m };
}

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]/categorias/[modalidade]">): Promise<Metadata> {
  const { m } = await carregar(params);
  return { title: `Categorias · ${m.nome}` };
}

export default async function PaginaCategoriasModalidade({ params }: PageProps<"/admin/eventos/[evento]/categorias/[modalidade]">) {
  const { evento, m, base } = await carregar(params);
  return <GestaoCategorias evento={evento} modalidade={m} base={base} />;
}

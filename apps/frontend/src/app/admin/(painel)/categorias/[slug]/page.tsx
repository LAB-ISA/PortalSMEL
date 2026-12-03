import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GestaoCategorias } from "@/components/admin/GestaoCategorias";
import { buscarModalidade, modalidades } from "@/lib/dados";

export function generateStaticParams() {
  return modalidades.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/admin/categorias/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Categorias · ${buscarModalidade(slug)?.nome ?? ""}` };
}

export default async function PaginaCategoriasModalidade({ params }: PageProps<"/admin/categorias/[slug]">) {
  const { slug } = await params;
  const m = buscarModalidade(slug);
  if (!m) notFound();
  return <GestaoCategorias modalidade={m} />;
}

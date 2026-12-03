import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioModalidade } from "@/components/admin/FormularioModalidade";
import { Icone } from "@/components/ui/Icone";
import { buscarModalidade, modalidades } from "@/lib/dados";

export function generateStaticParams() {
  return modalidades.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/admin/modalidades/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Editar ${buscarModalidade(slug)?.nome ?? "modalidade"}` };
}

export default async function PaginaEditarModalidade({ params }: PageProps<"/admin/modalidades/[slug]">) {
  const { slug } = await params;
  const m = buscarModalidade(slug);
  if (!m) notFound();
  return (
    <>
      <Link href="/admin/modalidades" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-tinta-2 hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Modalidades
      </Link>
      <CabecalhoAdmin titulo={`Editar ${m.nome}`} descricao={`Coordenação: ${m.responsavel}.`} />
      <FormularioModalidade inicial={m} />
    </>
  );
}

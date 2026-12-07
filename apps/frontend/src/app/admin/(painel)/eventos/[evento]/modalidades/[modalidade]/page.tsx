import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioModalidade } from "@/components/admin/FormularioModalidade";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Icone } from "@/components/ui/Icone";
import { eventos } from "@/lib/dados";
import { buscarModalidadeDoEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.flatMap((e) => e.modalidades.map((m) => ({ evento: e.slug, modalidade: m.slug })));
}

async function carregar(params: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">["params"]) {
  const { modalidade } = await params;
  const area = await eventoDaRota(params);
  const m = buscarModalidadeDoEvento(area.evento, modalidade);
  if (!m) notFound();
  return { ...area, m };
}

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">): Promise<Metadata> {
  const { m } = await carregar(params);
  return { title: `Editar ${m.nome}` };
}

export default async function PaginaEditarModalidade({ params }: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">) {
  const { m, base } = await carregar(params);
  return (
    <>
      <Link href={`${base}/modalidades`} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Modalidades
      </Link>
      <CabecalhoAdmin titulo={`Editar ${m.nome}`} descricao={`Coordenação: ${m.responsavel}.`} />
      <FormularioModalidade inicial={m} base={base} />
    </>
  );
}

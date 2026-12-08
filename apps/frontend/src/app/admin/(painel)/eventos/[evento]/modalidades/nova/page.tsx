import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioModalidade } from "@/components/admin/FormularioModalidade";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Icone } from "@/components/ui/Icone";
import { listarTiposDocumento } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Nova modalidade" };

export default async function PaginaNovaModalidade({ params }: PageProps<"/admin/eventos/[evento]/modalidades/nova">) {
  // Lido no pedido, não no build: os tipos de documento vêm da API (o CI faz o build sem API_URL).
  await connection();
  const [{ evento, base }, tipos] = await Promise.all([eventoDaRota(params), listarTiposDocumento()]);
  return (
    <>
      <Link href={`${base}/modalidades`} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-tinta-2 hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Modalidades
      </Link>
      <CabecalhoAdmin titulo="Nova modalidade" descricao="Depois de criar, cadastre as categorias e o limite de vagas de cada uma." />
      <FormularioModalidade base={base} tipos={tipos} eventoId={evento.id} eventoSlug={evento.slug} />
    </>
  );
}

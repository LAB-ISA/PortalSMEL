import type { Metadata } from "next";
import { SemDados } from "@/components/admin/CabecalhoAdmin";
import { GestaoCategorias } from "@/components/admin/GestaoCategorias";
import { eventoDaRota } from "@/components/admin/areaEvento";

export const metadata: Metadata = { title: "Categorias e vagas" };

/** Abre na primeira modalidade do evento; as outras ficam nas abas. */
export default async function PaginaCategorias({ params }: PageProps<"/admin/eventos/[evento]/categorias">) {
  const { evento, base } = await eventoDaRota(params);
  const primeira = evento.modalidades[0];
  if (!primeira) return <SemDados titulo="Nenhuma modalidade cadastrada" texto="Cadastre uma modalidade para definir as categorias e as vagas." />;
  return <GestaoCategorias evento={evento} modalidade={primeira} base={base} />;
}

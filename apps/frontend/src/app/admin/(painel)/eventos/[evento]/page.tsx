import type { Metadata } from "next";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { VisaoGeralEvento } from "@/components/admin/VisaoGeralEvento";

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]">): Promise<Metadata> {
  const { nome } = await eventoDaRota(params);
  return { title: nome };
}

/** Visão geral do evento (o Festival também): vagas, ocupação e fila de cada modalidade, com os números reais da API. */
export default async function PaginaVisaoGeral({ params }: PageProps<"/admin/eventos/[evento]">) {
  const { evento, base } = await eventoDaRota(params);
  return <VisaoGeralEvento evento={evento} base={base} />;
}

import type { Metadata } from "next";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { PainelFestival } from "@/components/admin/PainelFestival";
import { VisaoGeralEvento } from "@/components/admin/VisaoGeralEvento";
import { festival } from "@/lib/dados";

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]">): Promise<Metadata> {
  const { nome } = await eventoDaRota(params);
  return { title: nome };
}

/** Visão geral do evento. O Festival tem o painel completo; os outros mostram vagas e modalidades. */
export default async function PaginaVisaoGeral({ params }: PageProps<"/admin/eventos/[evento]">) {
  const { evento, base } = await eventoDaRota(params);
  return evento.slug === festival.slug ? <PainelFestival base={base} /> : <VisaoGeralEvento evento={evento} base={base} />;
}

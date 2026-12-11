import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { ChecklistEstrutura } from "@/components/admin/ChecklistEstrutura";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { buscarEstrutura } from "@/lib/api/estrutura";

export const metadata: Metadata = { title: "Estrutura e material" };

export default async function PaginaEstrutura({ params }: PageProps<"/admin/eventos/[evento]/estrutura">) {
  const { evento, token } = await eventoDaRota(params);
  const checklist = await buscarEstrutura(token, evento.slug);
  return (
    <>
      <CabecalhoAdmin
        titulo="Estrutura e material"
        descricao="O que precisa ser pedido para o evento (camisas, toldos, material esportivo...), em que pé está cada pedido e as tarefas da organização."
      />
      <ChecklistEstrutura eventoSlug={evento.slug} inicial={checklist} />
    </>
  );
}

import { redirect } from "next/navigation";
import { baseEvento } from "@/lib/admin";

/**
 * A conferência de documentos de um evento foi centralizada por inscrição e participante em /inscricoes.
 * Mantemos este redirecionamento para não quebrar favoritos ou links antigos.
 */
export default async function PaginaAdminDocumentosEvento({ params }: PageProps<"/admin/eventos/[evento]/documentos">) {
  const { evento } = await params;
  redirect(`${baseEvento(evento)}/inscricoes?filtro=analise`);
}

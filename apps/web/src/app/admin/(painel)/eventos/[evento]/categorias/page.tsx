import { redirect } from "next/navigation";

/** Endereço antigo: categorias e vagas agora ficam dentro de cada modalidade. */
export default async function PaginaCategorias({ params }: PageProps<"/admin/eventos/[evento]/categorias">) {
  const { evento } = await params;
  redirect(`/admin/eventos/${encodeURIComponent(evento)}/modalidades`);
}

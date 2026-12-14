import { redirect } from "next/navigation";

/** Endereço antigo: leva para a aba "Categorias e vagas" do perfil da modalidade. */
export default async function PaginaCategoriasModalidade({ params }: PageProps<"/admin/eventos/[evento]/categorias/[modalidade]">) {
  const { evento, modalidade } = await params;
  redirect(`/admin/eventos/${encodeURIComponent(evento)}/modalidades/${encodeURIComponent(modalidade)}/categorias`);
}

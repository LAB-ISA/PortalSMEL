import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioNoticia } from "@/components/admin/FormularioNoticia";
import { exigirAdmin } from "@/lib/api/admin";
import { listarEventosAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Nova notícia" };

export default async function PaginaNovaNoticia() {
  const { token } = await exigirAdmin();
  const eventos = await listarEventosAdmin(token);
  return (
    <>
      <CabecalhoAdmin titulo="Nova notícia" descricao="Salve como rascunho para revisar antes de publicar." />
      <FormularioNoticia eventos={eventos.map((e) => ({ id: e.id, slug: e.slug, nome: `${e.nome} ${e.edicao}` }))} />
    </>
  );
}

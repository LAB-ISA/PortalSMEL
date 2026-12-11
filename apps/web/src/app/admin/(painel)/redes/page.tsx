import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioRedes } from "@/components/admin/FormularioRedes";
import { connection } from "next/server";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarRedes } from "@/lib/api/conteudo";

export const metadata: Metadata = { title: "Redes sociais" };

export default async function PaginaRedes() {
  await connection();
  await exigirAdmin();
  const redes = await buscarRedes();
  return (
    <>
      <CabecalhoAdmin titulo="Redes sociais" descricao="O Instagram da Secretaria aparece nas páginas de resultado. Deixe em branco para não mostrar." />
      <FormularioRedes instagramAtual={redes.instagram ?? undefined} />
    </>
  );
}

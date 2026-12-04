import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioRedes } from "@/components/admin/FormularioRedes";
import { instagramSecretaria } from "@/lib/redes";

export const metadata: Metadata = { title: "Redes sociais" };

export default function PaginaRedes() {
  return (
    <>
      <CabecalhoAdmin titulo="Redes sociais" descricao="O Instagram da Secretaria aparece nas páginas de resultado. Deixe em branco para não mostrar." />
      <FormularioRedes instagramAtual={instagramSecretaria.usuario} />
    </>
  );
}

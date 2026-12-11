import type { Metadata } from "next";
import { connection } from "next/server";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { GestaoTiposDocumento } from "@/components/admin/GestaoTiposDocumento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarTiposDocumentoAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Tipos de documento" };

export default async function PaginaTiposDocumento() {
  await connection();
  const { admin, token } = await exigirAdmin();
  const tipos = await listarTiposDocumentoAdmin(token);
  return (
    <>
      <CabecalhoAdmin
        titulo="Tipos de documento"
        descricao="Os documentos que as modalidades e as turmas podem pedir. Depois de cadastrar, marque o documento na tela da modalidade."
      />
      <GestaoTiposDocumento tipos={tipos} podeEditar={admin.role === "ADMIN"} />
    </>
  );
}

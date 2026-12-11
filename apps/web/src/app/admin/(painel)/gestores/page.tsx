import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { GestaoGestores } from "@/components/admin/GestaoGestores";
import { exigirAdmin } from "@/lib/api/admin";
import { listarGestores } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Gestores" };

export default async function PaginaGestores() {
  await connection();
  const { admin, token } = await exigirAdmin();
  // Só a administração geral cuida dos gestores (a API também recusa).
  if (admin.role !== "ADMIN") redirect("/admin");
  const gestores = await listarGestores(token);
  return (
    <>
      <CabecalhoAdmin
        titulo="Gestores de modalidade"
        descricao="Quem cuida de uma modalidade vê e analisa só os documentos e as inscrições dela. Depois de cadastrar, escolha o gestor na tela da modalidade."
      />
      <GestaoGestores gestores={gestores} />
    </>
  );
}

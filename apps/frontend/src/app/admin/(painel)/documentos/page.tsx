import type { Metadata } from "next";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { documentosAnalise, modalidades } from "@/lib/dados";

export const metadata: Metadata = { title: "Análise de documentos" };

export default function PaginaAdminDocumentos() {
  const provas = Object.fromEntries(modalidades.flatMap((m) => m.categorias.map((c) => [c.id, `${m.nome} · ${c.nome}`])));
  return (
    <>
      <CabecalhoAdmin titulo="Análise de documentos" descricao="Confira cada arquivo e aprove ou recuse com o motivo. O atleta é avisado na hora." />
      <AnaliseDocumentos documentos={documentosAnalise} provas={provas} />
    </>
  );
}

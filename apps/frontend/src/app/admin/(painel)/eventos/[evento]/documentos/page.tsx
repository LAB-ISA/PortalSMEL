import type { Metadata } from "next";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { doEvento, provasDoEvento } from "@/lib/admin";
import { documentosAnalise } from "@/lib/dados";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaAdminDocumentos({ params }: PageProps<"/admin/eventos/[evento]/documentos">) {
  const { evento } = await eventoDaRota(params);
  const documentos = doEvento(documentosAnalise, evento);
  return (
    <>
      <CabecalhoAdmin titulo="Documentos" descricao="Confira cada arquivo e aprove ou recuse com o motivo. O atleta é avisado na hora." />
      {documentos.length ? (
        <AnaliseDocumentos documentos={documentos} provas={provasDoEvento(evento)} />
      ) : (
        <SemDados titulo="Nenhum documento para analisar" texto="Os documentos enviados pelos inscritos deste evento aparecem aqui para conferência." />
      )}
    </>
  );
}

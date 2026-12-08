import type { Metadata } from "next";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarDocumentosParaAnalise } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaAdminDocumentos({ params }: PageProps<"/admin/eventos/[evento]/documentos">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const documentos = evento.destaque ? await listarDocumentosParaAnalise(token) : [];

  return (
    <>
      <CabecalhoAdmin
        titulo="Documentos"
        descricao="Confira cada arquivo enviado (perfil, dependentes e inscrições) e aprove ou recuse com o motivo."
      />
      {documentos.length ? (
        <AnaliseDocumentos documentos={documentos} />
      ) : (
        <SemDados
          titulo="Nenhum documento para analisar"
          texto="Os documentos enviados pelos participantes e inscritos aparecem aqui para conferência."
        />
      )}
    </>
  );
}

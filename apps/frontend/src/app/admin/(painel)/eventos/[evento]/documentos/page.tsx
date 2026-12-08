import type { Metadata } from "next";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarDocumentosParaAnalise } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaAdminDocumentos({ params }: PageProps<"/admin/eventos/[evento]/documentos">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const documentos = await listarDocumentosParaAnalise(token, evento.slug);

  return (
    <>
      <CabecalhoAdmin
        titulo="Documentos"
        descricao="Documentos enviados pelos inscritos deste evento (perfil, dependentes, menores autorizados e específicos). Aprovar ou recusar recalcula as inscrições na hora."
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

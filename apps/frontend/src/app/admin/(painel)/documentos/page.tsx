import type { Metadata } from "next";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarDocumentosParaAnalise } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Documentos do portal" };

/**
 * Mesa avaliadora global: reúne documentos de perfil, dependentes, menores autorizados,
 * inscrições em eventos e matrículas em turmas de projetos.
 */
export default async function PaginaDocumentosPortal() {
  const { token } = await exigirAdmin();
  const documentos = await listarDocumentosParaAnalise(token);

  return (
    <>
      <CabecalhoAdmin
        titulo="Documentos"
        descricao="Todos os arquivos enviados no portal (perfil, eventos e matrículas em projetos). Aprovar ou recusar atualiza todas as inscrições e matrículas ligadas ao documento."
      />
      {documentos.length ? (
        <AnaliseDocumentos documentos={documentos} />
      ) : (
        <SemDados
          titulo="Nenhum documento para analisar"
          texto="Os documentos enviados pelos participantes em eventos, projetos ou no perfil aparecem aqui."
        />
      )}
    </>
  );
}

/** Conversão dos documentos do perfil (API) para o que as telas mostram. */
import type { DocumentosDoPerfil, StatusDocumentoPessoa } from "@festival-de-verao/shared-types";
import type { DocumentoParticipante, StatusDocumento } from "./tipos";

export interface SecaoDocumentos {
  titulo: string;
  /** Ausente no titular. */
  dependenteId?: string;
  documentos: DocumentoParticipante[];
}

const statusDaApi: Record<StatusDocumentoPessoa, StatusDocumento> = {
  APROVADO: "aprovado",
  EM_ANALISE: "em_analise",
  RECUSADO: "recusado",
};

const dataBrasilia = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Uma seção por pessoa (titular primeiro), com uma linha por tipo de documento. Tipo sem envio vira "pendente".
 * `exigido` fica false até as inscrições reais dizerem quais documentos cada uma pede.
 */
export function secoesDocumentos(perfil: DocumentosDoPerfil): SecaoDocumentos[] {
  return perfil.pessoas.map(({ pessoa, documentos }) => ({
    titulo: pessoa.tipo === "titular" ? "Seus documentos" : `Documentos de ${pessoa.nome}`,
    dependenteId: pessoa.tipo === "dependente" ? pessoa.id : undefined,
    documentos: perfil.tipos.map((tipo): DocumentoParticipante => {
      const doc = documentos.find((d) => d.tipoSlug === tipo.slug);
      if (!doc) {
        return { id: `pendente-${pessoa.id}-${tipo.slug}`, tipo: tipo.nome, tipoSlug: tipo.slug, pessoaId: pessoa.id, status: "pendente", exigido: false, inscricoes: [] };
      }
      return {
        id: doc.id,
        tipo: tipo.nome,
        tipoSlug: tipo.slug,
        pessoaId: pessoa.id,
        arquivo: doc.nomeArquivo,
        enviadoEm: dataBrasilia.format(new Date(doc.enviadoEm)),
        status: statusDaApi[doc.status],
        motivo: doc.motivoRecusa ?? undefined,
        exigido: false,
        inscricoes: [],
      };
    }),
  }));
}

/** 10485760 para "10 MB"; 1572864 para "1,5 MB". */
export function formatarMb(bytes: number): string {
  const mb = Math.round((bytes / 1048576) * 10) / 10;
  return `${String(mb).replace(".", ",")} MB`;
}

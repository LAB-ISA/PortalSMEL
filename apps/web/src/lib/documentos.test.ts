import type { DocumentosDoPerfil } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { formatarMb, secoesDocumentos } from "./documentos";

const perfil: DocumentosDoPerfil = {
  limiteBytes: 10485760,
  tipos: [
    { id: "t1", slug: "rg", nome: "Documento de identidade", descricao: null, reaproveitavel: true },
    { id: "t2", slug: "comprovante-residencia", nome: "Comprovante de residência", descricao: null, reaproveitavel: true },
  ],
  pessoas: [
    {
      pessoa: { tipo: "titular", id: "u1", nome: "Marina Costa" },
      documentos: [
        { id: "d1", tipoSlug: "rg", nomeArquivo: "rg.pdf", enviadoEm: "2026-12-07T13:00:00.000Z", status: "RECUSADO", motivoRecusa: "Ilegível" },
      ],
    },
    { pessoa: { tipo: "dependente", id: "dep1", nome: "Theo Costa" }, documentos: [] },
  ],
};

describe("secoesDocumentos", () => {
  test("uma seção por pessoa, titular primeiro, com o título certo", () => {
    const s = secoesDocumentos(perfil);
    expect(s.map((x) => x.titulo)).toEqual(["Seus documentos", "Documentos de Theo Costa"]);
    expect(s[0].dependenteId).toBeUndefined();
    expect(s[1].dependenteId).toBe("dep1");
  });

  test("documento enviado vira linha com status, arquivo, data e motivo", () => {
    const [titular] = secoesDocumentos(perfil);
    expect(titular.documentos[0]).toEqual({
      id: "d1",
      tipo: "Documento de identidade",
      tipoSlug: "rg",
      pessoaId: "u1",
      arquivo: "rg.pdf",
      enviadoEm: "07/12/2026",
      status: "recusado",
      motivo: "Ilegível",
      exigido: false,
      inscricoes: [],
    });
  });

  test("tipo sem envio aparece como pendente, sem arquivo", () => {
    const [, dependente] = secoesDocumentos(perfil);
    expect(dependente.documentos.map((d) => [d.tipoSlug, d.status, d.arquivo])).toEqual([
      ["rg", "pendente", undefined],
      ["comprovante-residencia", "pendente", undefined],
    ]);
  });
});

describe("formatarMb", () => {
  test("inteiro sem casas, fração com vírgula", () => {
    expect(formatarMb(10485760)).toBe("10 MB");
    expect(formatarMb(1572864)).toBe("1,5 MB");
  });
});

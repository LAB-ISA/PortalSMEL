import type { InscricaoPainelItem } from "@festival-de-verao/shared-types";
import { describe, expect, it } from "vitest";
import { categoriasDoCheckin, filtrarCheckin, urlCheckin } from "./checkin";

function inscricao(p: Partial<InscricaoPainelItem> & { protocolo: string }): InscricaoPainelItem {
  return {
    id: p.protocolo,
    status: "confirmada",
    presencaDia: "PENDENTE",
    posicaoFilaEspera: null,
    atleta: "Responsável",
    email: "r@email.com",
    equipe: null,
    representanteNaEquipe: true,
    modalidadeSlug: "surf",
    modalidadeNome: "Surf",
    categoriaId: "cat-open",
    categoriaNome: "Open",
    temMenor: false,
    motivoCancelamento: null,
    criadaEm: "2026-12-01T12:00:00.000Z",
    prazoEm: null,
    filaConfirmarAte: null,
    documentosOk: 3,
    documentosEmAnalise: 0,
    documentosTotal: 3,
    telefone: null,
    cidade: null,
    emergenciaNome: null,
    emergenciaTelefone: null,
    integrantes: [],
    ...p,
  } as InscricaoPainelItem;
}

const atleta = (nome: string, cpf: string | null = null) => ({
  id: nome,
  nome,
  situacao: "CONFIRMADO" as const,
  ehResponsavel: false,
  menor: false,
  dependente: false,
  cpf,
  dataNascimento: "2000-01-01",
  camiseta: "M",
  email: null,
  telefone: null,
  cidade: null,
  responsavelNome: null,
  responsavelCpf: null,
  responsavelParentesco: null,
  responsavelEmail: null,
  autorizadoEm: null,
  documentos: [],
});

const lista = [
  inscricao({ protocolo: "FV-2027-000001", integrantes: [atleta("João Araújo", "***.222.333-**")] }),
  inscricao({ protocolo: "FV-2027-000002", equipe: "Ondas de Itaúna", integrantes: [atleta("Maria Souza", "***.666.777-**"), atleta("Ana Lima")], presencaDia: "PRESENTE" }),
  inscricao({ protocolo: "FV-2027-000003", categoriaId: "cat-sub18", categoriaNome: "Sub 18", integrantes: [atleta("Pedro Alves")], presencaDia: "FALTOU" }),
  inscricao({ protocolo: "FV-2027-000004", modalidadeSlug: "altinha", modalidadeNome: "Altinha", categoriaId: "cat-alt", categoriaNome: "Quarteto", integrantes: [atleta("Bia")] }),
];

describe("filtrarCheckin", () => {
  it("sem busca devolve tudo", () => {
    expect(filtrarCheckin(lista, "  ")).toHaveLength(4);
  });

  it("acha pelo nome de qualquer atleta, sem diferenciar acento e maiúscula", () => {
    expect(filtrarCheckin(lista, "joao araujo").map((i) => i.protocolo)).toEqual(["FV-2027-000001"]);
    expect(filtrarCheckin(lista, "ANA").map((i) => i.protocolo)).toEqual(["FV-2027-000002"]);
  });

  it("acha pelo nome da equipe", () => {
    expect(filtrarCheckin(lista, "itauna").map((i) => i.protocolo)).toEqual(["FV-2027-000002"]);
  });

  // A API manda o CPF mascarado (***.222.333-**, LGPD): a busca confere os 6 dígitos do meio.
  it("acha pelo CPF inteiro, com ou sem pontuação", () => {
    expect(filtrarCheckin(lista, "111.222.333-44").map((i) => i.protocolo)).toEqual(["FV-2027-000001"]);
    expect(filtrarCheckin(lista, "55566677788").map((i) => i.protocolo)).toEqual(["FV-2027-000002"]);
  });

  it("acha por parte dos dígitos do meio do CPF", () => {
    expect(filtrarCheckin(lista, "666.777").map((i) => i.protocolo)).toEqual(["FV-2027-000002"]);
    expect(filtrarCheckin(lista, "2223").map((i) => i.protocolo)).toEqual(["FV-2027-000001"]);
  });

  it("CPF inteiro de outra pessoa não acha ninguém", () => {
    expect(filtrarCheckin(lista, "999.888.777-66")).toEqual([]);
  });

  it("acha pelo protocolo, inteiro ou o fim dele", () => {
    expect(filtrarCheckin(lista, "fv-2027-000003").map((i) => i.protocolo)).toEqual(["FV-2027-000003"]);
    expect(filtrarCheckin(lista, "000004").map((i) => i.protocolo)).toEqual(["FV-2027-000004"]);
  });
});

describe("categoriasDoCheckin", () => {
  it("agrupa por categoria, em ordem de modalidade e nome, com total e presentes", () => {
    expect(categoriasDoCheckin(lista)).toEqual([
      { id: "cat-alt", nome: "Quarteto", modalidade: "Altinha", total: 1, presentes: 0 },
      { id: "cat-open", nome: "Open", modalidade: "Surf", total: 2, presentes: 1 },
      { id: "cat-sub18", nome: "Sub 18", modalidade: "Surf", total: 1, presentes: 0 },
    ]);
  });
});

describe("urlCheckin", () => {
  it("monta o link do QR para o check-in já filtrado pela inscrição", () => {
    expect(urlCheckin("https://esporte.saquarema.rj.gov.br/", "festival-de-verao-2027", "FV-2027-000001")).toBe(
      "https://esporte.saquarema.rj.gov.br/admin/eventos/festival-de-verao-2027/check-in?protocolo=FV-2027-000001",
    );
  });
});

import { describe, expect, test } from "vitest";
import type { ParticipacaoHistorico } from "@festival-de-verao/shared-types";
import { agruparPorAno, filtrarPorPessoa, pessoasDoHistorico, resumoHistorico, rotuloColocacao } from "./historico-atleta";

function p(parcial: Partial<ParticipacaoHistorico> & { inscricaoId: string }): ParticipacaoHistorico {
  return {
    pessoa: { tipo: "eu", id: "u-1", nome: "Marina Costa" },
    evento: { slug: "copa", nome: "Copa de Futsal 2026", ano: 2026 },
    modalidade: "Futsal",
    categoria: "Adulto",
    nomeEquipe: null,
    presenca: "PRESENTE",
    colocacao: null,
    certificado: true,
    dataProva: "2026-03-14",
    ...parcial,
  };
}

const theo = { tipo: "dependente" as const, id: "d-1", nome: "Theo Costa" };
const lista = [
  p({ inscricaoId: "a", pessoa: theo, colocacao: 1 }),
  p({ inscricaoId: "b", colocacao: 5 }),
  p({ inscricaoId: "c", evento: { slug: "corrida", nome: "Corrida 2025", ano: 2025 }, dataProva: "2025-05-01", presenca: "FALTOU", certificado: false, colocacao: 3 }),
];

describe("histórico do atleta (funções da aba)", () => {
  test("pessoasDoHistorico: sem repetir e com 'eu' primeiro", () => {
    expect(pessoasDoHistorico(lista)).toEqual([
      { tipo: "eu", id: "u-1", nome: "Marina Costa" },
      theo,
    ]);
  });

  test("filtrarPorPessoa: null = todos", () => {
    expect(filtrarPorPessoa(lista, null)).toHaveLength(3);
    expect(filtrarPorPessoa(lista, "d-1").map((x) => x.inscricaoId)).toEqual(["a"]);
  });

  test("agruparPorAno: anos do mais recente ao mais antigo, ordem interna preservada", () => {
    expect(agruparPorAno(lista).map((g) => [g.ano, g.itens.map((x) => x.inscricaoId)])).toEqual([
      [2026, ["a", "b"]],
      [2025, ["c"]],
    ]);
  });

  test("resumoHistorico: participações, presenças e pódios (1º a 3º)", () => {
    expect(resumoHistorico(lista)).toEqual({ participacoes: 3, presencas: 2, podios: 2 });
  });

  test("rotuloColocacao: ouro, prata, bronze e o resto neutro; sem colocação, nada", () => {
    expect(rotuloColocacao(1)).toEqual({ texto: "1º lugar", tom: "ouro" });
    expect(rotuloColocacao(2)).toEqual({ texto: "2º lugar", tom: "prata" });
    expect(rotuloColocacao(3)).toEqual({ texto: "3º lugar", tom: "bronze" });
    expect(rotuloColocacao(5)).toEqual({ texto: "5º lugar", tom: "neutro" });
    expect(rotuloColocacao(null)).toBeNull();
  });
});

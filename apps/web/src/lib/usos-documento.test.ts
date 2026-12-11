import { describe, expect, it } from "vitest";
import { agruparUsos, resumoUsos } from "./usos-documento";

describe("agruparUsos", () => {
  it("agrupa modalidades pelo evento sem repetir o nome dele", () => {
    const g = agruparUsos(["Surf (Festival de Verão Saquarema)", "Futmesa (Festival de Verão Saquarema)", "Corrida 5 km (Corrida de Rua)"]);
    expect(g).toEqual([
      { nome: "Festival de Verão Saquarema", tipo: "modalidade", itens: ["Surf", "Futmesa"] },
      { nome: "Corrida de Rua", tipo: "modalidade", itens: ["Corrida 5 km"] },
    ]);
  });

  it("agrupa turmas pelo projeto", () => {
    expect(agruparUsos(["Escolinha de Surf · Turma da manhã"])).toEqual([{ nome: "Escolinha de Surf", tipo: "turma", itens: ["Turma da manhã"] }]);
  });

  it("mantém um nome fora do padrão em Outros", () => {
    expect(agruparUsos(["Avulso"])).toEqual([{ nome: "Outros", tipo: "modalidade", itens: ["Avulso"] }]);
  });
});

describe("resumoUsos", () => {
  it("conta modalidades e turmas no singular e no plural", () => {
    expect(resumoUsos(agruparUsos(["A (E)", "B (E)"]))).toBe("Pedido em 2 modalidades");
    expect(resumoUsos(agruparUsos(["P · T"]))).toBe("Pedido em 1 turma");
    expect(resumoUsos(agruparUsos(["A (E)", "P · T", "P · U"]))).toBe("Pedido em 1 modalidade e 2 turmas");
  });

  it("avisa quando ninguém pede o documento", () => {
    expect(resumoUsos([])).toBe("Ainda não é pedido em nenhuma modalidade ou turma");
  });
});

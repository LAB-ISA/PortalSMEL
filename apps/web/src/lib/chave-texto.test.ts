import { describe, expect, it } from "vitest";
import { horaDeBrasilia, placarMeuTexto, placarTexto, quandoOnde } from "./chave-texto";

describe("quandoOnde", () => {
  it("junta hora e quadra, ou só o que existe", () => {
    expect(quandoOnde({ horario: "9h30", quadra: "Quadra 2" })).toBe("9h30 · Quadra 2");
    expect(quandoOnde({ horario: "9h30", quadra: null })).toBe("9h30");
    expect(quandoOnde({ horario: null, quadra: "Quadra 2" })).toBe("Quadra 2");
    expect(quandoOnde({ horario: null, quadra: null })).toBe("");
  });
});

describe("placares", () => {
  it("placar público, com e sem pênaltis", () => {
    expect(placarTexto({ placar: { a: 2, b: 1, desempate: null, penaltis: null } })).toBe("2 × 1");
    expect(placarTexto({ placar: { a: 1, b: 1, desempate: "a", penaltis: { a: 4, b: 3 } } })).toBe("1 × 1 (4 × 3 nos pênaltis)");
  });
  it("placar do atleta, do ponto de vista dele", () => {
    const base = { meu: 3, dele: 1, meuDesempate: null, deleDesempate: null };
    expect(placarMeuTexto({ placar: base })).toBe("3 × 1");
    expect(placarMeuTexto({ placar: { meu: 1, dele: 1, meuDesempate: 3, deleDesempate: 4 } })).toBe("1 × 1 (3 × 4 nos pênaltis)");
    expect(placarMeuTexto({ placar: null })).toBe("");
  });
});

describe("horaDeBrasilia", () => {
  it("mostra a hora de Brasília, não a do servidor", () => {
    expect(horaDeBrasilia("2027-01-10T15:05:00.000Z")).toBe("12:05");
  });
});

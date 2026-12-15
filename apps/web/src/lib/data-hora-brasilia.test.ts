import { describe, expect, it } from "vitest";
import { dataHoraLocalParaISO, isoParaDataHoraLocal } from "./data-hora-brasilia";

describe("data e hora de Brasília no painel", () => {
  it("vazio limpa a data", () => {
    expect(dataHoraLocalParaISO("")).toBeNull();
    expect(dataHoraLocalParaISO("   ")).toBeNull();
  });

  it("o valor do campo datetime-local vira ISO com o fuso de Brasília", () => {
    expect(dataHoraLocalParaISO("2026-12-20T09:00")).toBe("2026-12-20T09:00:00-03:00");
  });

  it("qualquer outra coisa é inválida", () => {
    expect(dataHoraLocalParaISO("20/12/2026 9h")).toBe("invalida");
    expect(dataHoraLocalParaISO("2026-13-40T25:00")).toBe("invalida");
  });

  it("ISO salvo volta para o campo no horário de Brasília", () => {
    expect(isoParaDataHoraLocal("2026-12-20T12:00:00.000Z")).toBe("2026-12-20T09:00");
    expect(isoParaDataHoraLocal("2027-01-01T02:05:00.000Z")).toBe("2026-12-31T23:05");
    expect(isoParaDataHoraLocal(null)).toBe("");
  });
});

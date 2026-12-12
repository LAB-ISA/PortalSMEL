import { describe, expect, it } from "vitest";
import { normalizarCodigo } from "./codigo-painel";

describe("normalizarCodigo", () => {
  it.each(["123456", " 123 456 ", "123-456", "048213"])("aceita %j", (texto) => {
    expect(normalizarCodigo(texto)).toMatch(/^\d{6}$/);
  });

  it("guarda os zeros à esquerda e tira o resto", () => {
    expect(normalizarCodigo(" 048-213 ")).toBe("048213");
  });

  it.each(["", "12345", "1234567", "abcdef", "12 34 5"])("recusa %j", (texto) => {
    expect(normalizarCodigo(texto)).toBeNull();
  });
});

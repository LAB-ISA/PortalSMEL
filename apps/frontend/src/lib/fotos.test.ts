import { describe, expect, test } from "vitest";
import { LIMITE_FOTO_BYTES, validarDescricaoFoto, validarFoto } from "./fotos";

describe("validarFoto", () => {
  test("aceita JPG, PNG e WebP dentro do limite", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(validarFoto({ type, size: 1024 })).toBeUndefined();
    }
  });

  test("aceita arquivo com exatamente o limite", () => {
    expect(validarFoto({ type: "image/jpeg", size: LIMITE_FOTO_BYTES })).toBeUndefined();
  });

  test("recusa outros formatos", () => {
    expect(validarFoto({ type: "image/gif", size: 1024 })).toBe("Envie uma foto em JPG, PNG ou WebP.");
    expect(validarFoto({ type: "application/pdf", size: 1024 })).toBe("Envie uma foto em JPG, PNG ou WebP.");
  });

  test("recusa arquivo acima de 5 MB", () => {
    expect(LIMITE_FOTO_BYTES).toBe(5 * 1024 * 1024);
    expect(validarFoto({ type: "image/png", size: LIMITE_FOTO_BYTES + 1 })).toBe("A foto passa de 5 MB. Reduza o tamanho e tente de novo.");
  });

  test("recusa arquivo vazio", () => {
    expect(validarFoto({ type: "image/png", size: 0 })).toBe("O arquivo está vazio.");
  });
});

describe("validarDescricaoFoto", () => {
  test("exige descrição", () => {
    expect(validarDescricaoFoto("")).toBe("Descreva a foto para quem usa leitor de tela.");
    expect(validarDescricaoFoto("   ")).toBe("Descreva a foto para quem usa leitor de tela.");
  });

  test("aceita até 160 caracteres", () => {
    expect(validarDescricaoFoto("Atletas na areia da Praia de Itaúna")).toBeUndefined();
    expect(validarDescricaoFoto("a".repeat(160))).toBeUndefined();
  });

  test("recusa mais de 160 caracteres", () => {
    expect(validarDescricaoFoto("a".repeat(161))).toBe("Use no máximo 160 caracteres.");
  });
});

import { describe, expect, test } from "vitest";
import { lerInstagram, urlInstagram } from "./redes";

describe("lerInstagram", () => {
  test("aceita @perfil, perfil e o link do Instagram", () => {
    for (const entrada of ["@esporte.saquarema", "esporte.saquarema", "https://www.instagram.com/esporte.saquarema/", "instagram.com/esporte.saquarema?igsh=abc"]) {
      expect(lerInstagram(entrada)).toEqual({ usuario: "esporte.saquarema" });
    }
  });

  test("campo vazio quer dizer sem Instagram", () => {
    expect(lerInstagram("  ")).toEqual({ usuario: undefined });
  });

  test("recusa link de outro site e perfil com caractere inválido", () => {
    expect(lerInstagram("https://facebook.com/esporte")).toEqual({ erro: "Use o perfil do Instagram (ex.: @esporte.saquarema) ou o link instagram.com/…" });
    expect(lerInstagram("@esporte lazer")).toEqual({ erro: "O perfil só pode ter letras, números, ponto e sublinhado, até 30 caracteres." });
    expect(lerInstagram("@" + "a".repeat(31))).toEqual({ erro: "O perfil só pode ter letras, números, ponto e sublinhado, até 30 caracteres." });
  });
});

describe("urlInstagram", () => {
  test("monta o link sempre no domínio do Instagram", () => {
    expect(urlInstagram("esporte.saquarema")).toBe("https://www.instagram.com/esporte.saquarema/");
  });
});

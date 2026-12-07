import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./destino";

describe("destinoSeguro", () => {
  it("aceita caminho interno", () => {
    expect(destinoSeguro("/minha-conta/dados")).toBe("/minha-conta/dados");
    expect(destinoSeguro("/eventos?x=1")).toBe("/eventos?x=1");
  });

  it.each(["//mal.com", "/\\mal.com", "https://mal.com", "javascript:alert(1)", "", null, undefined, "minha-conta"])(
    "recusa %s e cai no padrão",
    (volta) => {
      expect(destinoSeguro(volta)).toBe("/minha-conta");
    },
  );

  it.each(["/\t/mal.com", "/\n/mal.com", "/\r/mal.com", "/\t\\mal.com", "/x\\y"])(
    "recusa caractere de controle ou barra invertida (%j)",
    (volta) => {
      expect(destinoSeguro(volta)).toBe("/minha-conta");
    },
  );

  it("usa o padrão informado", () => {
    expect(destinoSeguro("//x", "/admin")).toBe("/admin");
  });
});

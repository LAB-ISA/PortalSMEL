import { describe, expect, it } from "vitest";
import { MAXIMO_LOTE, nomeDaCopia, nomesDaLista } from "./categorias-lote";

describe("nomesDaLista", () => {
  it("um nome por linha, sem linhas vazias e com os espaços arrumados", () => {
    expect(nomesDaLista(" Masculino Sub 12 \r\n\nFeminino   Sub 12\n")).toEqual({ nomes: ["Masculino Sub 12", "Feminino Sub 12"] });
  });

  it("recusa lista vazia, nome curto, repetido e acima do limite", () => {
    expect(nomesDaLista(" \n ")).toEqual({ erro: "Informe o nome da categoria." });
    expect(nomesDaLista("A")).toEqual({ erro: 'O nome "A" é curto demais (mínimo 2 letras).' });
    expect(nomesDaLista("Open\nopen")).toEqual({ erro: 'O nome "open" aparece mais de uma vez.' });
    const muitos = Array.from({ length: MAXIMO_LOTE + 1 }, (_, n) => `Categoria ${n}`).join("\n");
    expect(nomesDaLista(muitos)).toEqual({ erro: `Crie no máximo ${MAXIMO_LOTE} categorias de uma vez.` });
  });
});

describe("nomeDaCopia", () => {
  it("acrescenta (cópia) sem passar do limite de 120 letras", () => {
    expect(nomeDaCopia("Open")).toBe("Open (cópia)");
    expect(nomeDaCopia("x".repeat(120))).toHaveLength(120);
  });
});

import { describe, expect, test } from "vitest";
import { lerAparencia, ROTULO_COR } from "./aparencia-modalidade";

describe("aparência da modalidade no painel", () => {
  test("lê cor, ícone e pictograma do formulário; pictograma vazio vira null (o site usa o ícone)", () => {
    expect(lerAparencia({ cor: "roxo", icone: "remo", pictograma: "surf" })).toEqual({ cor: "roxo", icone: "remo", pictograma: "surf" });
    expect(lerAparencia({ cor: "ciano", icone: "sol", pictograma: "" })).toEqual({ cor: "ciano", icone: "sol", pictograma: null });
  });

  test("valor fora das listas do portal é recusado", () => {
    expect(lerAparencia({ cor: "preto", icone: "remo", pictograma: "" })).toBeNull();
    expect(lerAparencia({ cor: "roxo", icone: "foguete", pictograma: "" })).toBeNull();
    expect(lerAparencia({ cor: "roxo", icone: "remo", pictograma: "xadrez" })).toBeNull();
  });

  test("toda cor do portal tem nome para a tela", () => {
    expect(Object.keys(ROTULO_COR)).toEqual(["turquesa", "amarelo", "laranja", "magenta", "roxo", "ciano"]);
  });
});

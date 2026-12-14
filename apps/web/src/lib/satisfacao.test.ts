import { describe, expect, test } from "vitest";
import { lerAvaliacao, percentual, ROTULO_NOTA } from "./satisfacao";

describe("pesquisa de satisfação", () => {
  test("lê a nota de 1 a 5 e o comentário (vazio não vai)", () => {
    expect(lerAvaliacao({ nota: "5", comentario: "  Muito bom!  " })).toEqual({ nota: 5, comentario: "Muito bom!" });
    expect(lerAvaliacao({ nota: "3", comentario: "" })).toEqual({ nota: 3 });
  });

  test("sem nota, nota fora de 1 a 5 ou comentário longo demais é recusado com a mensagem", () => {
    expect(lerAvaliacao({ nota: "", comentario: "" })).toEqual({ erro: "Escolha uma nota de 1 a 5." });
    expect(lerAvaliacao({ nota: "6", comentario: "" })).toEqual({ erro: "Escolha uma nota de 1 a 5." });
    expect(lerAvaliacao({ nota: "2.5", comentario: "" })).toEqual({ erro: "Escolha uma nota de 1 a 5." });
    expect(lerAvaliacao({ nota: "4", comentario: "x".repeat(1001) })).toEqual({ erro: "O comentário pode ter até 1000 caracteres." });
  });

  test("percentual arredondado; sem base, null", () => {
    expect(percentual(1, 3)).toBe(33);
    expect(percentual(3, 3)).toBe(100);
    expect(percentual(0, 0)).toBeNull();
  });

  test("toda nota tem um nome", () => {
    expect(ROTULO_NOTA).toEqual({ 1: "Muito ruim", 2: "Ruim", 3: "Regular", 4: "Boa", 5: "Ótima" });
  });
});

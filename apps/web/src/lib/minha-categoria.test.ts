import { describe, expect, it } from "vitest";
import { categoriasParaPessoas, generoDaCategoria } from "./minha-categoria";

const cat = (id: string, nome: string, extra: Partial<{ idadeMinima: number | null; idadeMaxima: number | null; genero: "masculino" | "feminino" | "misto" | "livre" }> = {}) => ({
  id,
  nome,
  idadeMinima: null,
  idadeMaxima: null,
  genero: "livre" as const,
  ...extra,
});

const marina = { nome: "Marina Costa", dataNascimento: "1996-03-14", genero: "FEMININO" as const };
const theo = { nome: "Theo Costa", dataNascimento: "2016-05-20", genero: "MASCULINO" as const };

describe("generoDaCategoria", () => {
  it("usa o gênero cadastrado e, quando é livre ou misto, o que o nome diz", () => {
    expect(generoDaCategoria(cat("1", "Open", { genero: "feminino" }))).toBe("feminino");
    expect(generoDaCategoria(cat("2", "Masculino Sub 12"))).toBe("masculino");
    expect(generoDaCategoria(cat("3", "Dupla Feminina Open"))).toBe("feminino");
    expect(generoDaCategoria(cat("4", "Dupla Mista"))).toBe("livre");
    expect(generoDaCategoria(cat("5", "Open"))).toBe("livre");
  });
});

describe("categoriasParaPessoas", () => {
  const categorias = [
    cat("fs12", "Feminino Sub 12", { idadeMaxima: 12 }),
    cat("ms12", "Masculino Sub 12", { idadeMaxima: 12 }),
    cat("fo", "Feminino Open"),
    cat("mo", "Masculino Open"),
    cat("m40", "Master 40+", { idadeMinima: 40 }),
  ];

  it("separa as categorias que servem para alguém (com os nomes) das outras, na ordem original", () => {
    expect(categoriasParaPessoas(categorias, [marina, theo], 2027)).toEqual({
      minhas: [
        { id: "ms12", nomes: ["Theo"] },
        { id: "fo", nomes: ["Marina"] },
        { id: "mo", nomes: ["Theo"] },
      ],
      outras: ["fs12", "m40"],
    });
  });

  it("idade esportiva conta só o ano: quem faz 12 em dezembro ainda é Sub 12", () => {
    const r = categoriasParaPessoas([cat("s12", "Sub 12", { idadeMaxima: 12 })], [{ nome: "Ana Lima", dataNascimento: "2015-12-31", genero: null }], 2027);
    expect(r.minhas).toEqual([{ id: "s12", nomes: ["Ana"] }]);
  });

  it("sem gênero informado, o gênero não filtra", () => {
    const r = categoriasParaPessoas(categorias, [{ ...theo, genero: null }], 2027);
    expect(r.minhas.map((m) => m.id)).toEqual(["fs12", "ms12", "fo", "mo"]);
    const outro = categoriasParaPessoas(categorias, [{ ...theo, genero: "NAO_INFORMADO" }], 2027);
    expect(outro.minhas).toHaveLength(4);
  });

  it("sem pessoas, nada é destacado", () => {
    expect(categoriasParaPessoas(categorias, [], 2027)).toEqual({ minhas: [], outras: ["fs12", "ms12", "fo", "mo", "m40"] });
  });
});

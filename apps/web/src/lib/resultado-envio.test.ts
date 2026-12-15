import { describe, expect, test } from "vitest";
import type { Resultado } from "@festival-de-verao/shared-types";
import { corpoDoResultado, marcaDoNome, resultadoParaEditar } from "./resultado-envio";

const resultado: Resultado = {
  eventoSlug: "copa",
  modalidadeSlug: "futsal",
  categoriaId: "c-1",
  categoria: "Adulto",
  publicado: false,
  classificacao: [
    { posicao: 1, nome: "Bacaxá FC", ligado: true },
    { posicao: 2, nome: "Convidado", ligado: false, inscricaoId: "nunca-vem" },
  ],
  inscritos: ["Bacaxá FC"],
  grupos: null,
  mataMata: null,
  doChaveamento: false,
};

describe("corpoDoResultado (o que a ação manda para a API)", () => {
  test("reabrir e salvar sem mexer não leva ligado nem inscricaoId (a API recusa campo a mais)", () => {
    expect(corpoDoResultado(resultado, true)).toEqual({
      classificacao: [
        { posicao: 1, nome: "Bacaxá FC" },
        { posicao: 2, nome: "Convidado" },
      ],
      grupos: null,
      mataMata: null,
      publicado: true,
    });
  });
});

describe("marcaDoNome (sinal ao lado de cada colocado)", () => {
  test("nome da lista de inscritos, sem diferenciar maiúsculas e espaços", () => {
    expect(marcaDoNome("  bacaxá fc", ["Bacaxá FC"])).toBe("inscrito");
  });
  test("nome de fora da lista", () => {
    expect(marcaDoNome("Time convidado", ["Bacaxá FC"])).toBe("fora");
  });
  test("campo vazio não mostra nada", () => {
    expect(marcaDoNome("  ", ["Bacaxá FC"])).toBeNull();
  });
});

describe("resultadoParaEditar", () => {
  const base = { eventoSlug: "copa", modalidadeSlug: "futsal", categoriaId: "c-2", categoria: "Sub-17" };

  test("categoria sem resultado gravado já vem com os inscritos (sugestões e marca Inscrito)", () => {
    const r = resultadoParaEditar(undefined, base, { "c-2": ["Bacaxá FC", "Itaúna"] });
    expect(r).toMatchObject({ ...base, publicado: false, classificacao: [], grupos: null, mataMata: null });
    expect(r.inscritos).toEqual(["Bacaxá FC", "Itaúna"]);
  });

  test("resultado gravado mantém o que veio e usa os inscritos da categoria", () => {
    const r = resultadoParaEditar(resultado, { ...base, categoriaId: "c-1" }, { "c-1": ["Tubarões"] });
    expect(r.classificacao).toBe(resultado.classificacao);
    expect(r.inscritos).toEqual(["Tubarões"]);
  });

  test("sem inscritos da categoria fica lista vazia", () => {
    expect(resultadoParaEditar(undefined, base, {}).inscritos).toEqual([]);
  });
});

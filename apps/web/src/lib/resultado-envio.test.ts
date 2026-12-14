import { describe, expect, test } from "vitest";
import type { Resultado } from "@festival-de-verao/shared-types";
import { corpoDoResultado, marcaDoNome } from "./resultado-envio";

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

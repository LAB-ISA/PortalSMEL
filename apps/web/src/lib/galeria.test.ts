import { describe, expect, test } from "vitest";
import type { FotoGaleria } from "@festival-de-verao/shared-types";
import { amostra, fotosDaModalidade, modalidadesDaGaleria, temMaisFotos } from "./galeria";

const foto = (id: string, modalidadeSlug: string | null, modalidadeNome: string | null = modalidadeSlug): FotoGaleria => ({
  id,
  url: `/arquivos/publicos/${id}.webp`,
  miniatura: `/arquivos/publicos/${id}-m.webp`,
  legenda: null,
  alt: "Foto",
  modalidadeSlug,
  modalidadeNome,
});

const fotos = [foto("1", "surf", "Surf"), foto("2", null), foto("3", "volei", "Vôlei de praia"), foto("4", "surf", "Surf")];

describe("galeria", () => {
  test("modalidadesDaGaleria conta por modalidade, em ordem de nome, e ignora as gerais", () => {
    expect(modalidadesDaGaleria(fotos)).toEqual([
      { slug: "surf", nome: "Surf", total: 2 },
      { slug: "volei", nome: "Vôlei de praia", total: 1 },
    ]);
  });

  test("fotosDaModalidade(null) devolve todas; com slug, só as dela", () => {
    expect(fotosDaModalidade(fotos, null)).toBe(fotos);
    expect(fotosDaModalidade(fotos, "surf").map((f) => f.id)).toEqual(["1", "4"]);
  });

  test("amostra corta em n sem mudar a ordem", () => {
    expect(amostra(fotos, 2).map((f) => f.id)).toEqual(["1", "2"]);
    expect(amostra(fotos, 10)).toHaveLength(4);
  });
});

describe("semFalha", () => {
  test("devolve o valor quando a busca dá certo e null quando falha (a galeria não derruba a página)", async () => {
    const { semFalha } = await import("./galeria");
    await expect(semFalha(Promise.resolve(1))).resolves.toBe(1);
    await expect(semFalha(Promise.reject(new Error("API fora")))).resolves.toBeNull();
  });
});

describe("temMaisFotos", () => {
  test("o link Ver todas só aparece quando há fotos além das mostradas", () => {
    expect(temMaisFotos(3, 4)).toBe(false);
    expect(temMaisFotos(4, 4)).toBe(false);
    expect(temMaisFotos(5, 4)).toBe(true);
  });
});

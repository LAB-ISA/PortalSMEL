import type { ResumoChaveamento } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { agruparChaveamentoPorModalidade, resumoModalidade } from "@/lib/chaveamentoModalidades";

const cat = (modalidadeSlug: string, categoria: string, extra: Partial<ResumoChaveamento> = {}): ResumoChaveamento => ({
  categoriaId: `${modalidadeSlug}-${categoria}`,
  categoria,
  modalidade: modalidadeSlug.toUpperCase(),
  modalidadeSlug,
  presentes: 0,
  situacao: "sem_sorteio",
  formato: null,
  espera: 0,
  aoVivo: 0,
  ...extra,
});

describe("agruparChaveamentoPorModalidade", () => {
  test("junta as categorias de cada modalidade, na ordem da API", () => {
    const g = agruparChaveamentoPorModalidade([cat("altinha", "Quarteto"), cat("beach", "Dupla C"), cat("beach", "Dupla D")]);
    expect(g.map((x) => [x.modalidadeSlug, x.categorias.map((c) => c.categoria)])).toEqual([
      ["altinha", ["Quarteto"]],
      ["beach", ["Dupla C", "Dupla D"]],
    ]);
  });

  test("conta sorteadas, em andamento, prontas para sortear e check-ins", () => {
    const [g] = agruparChaveamentoPorModalidade([
      cat("surf", "A", { situacao: "sorteado", presentes: 8 }),
      cat("surf", "B", { situacao: "em_andamento", presentes: 6 }),
      cat("surf", "C", { presentes: 4 }),
      cat("surf", "D"),
    ]);
    expect(g).toMatchObject({ comSorteio: 2, emAndamento: 1, prontasParaSortear: 1, presentes: 18 });
  });

  test("modalidade com jogo em andamento vem primeiro, depois a que tem categoria pronta para sortear", () => {
    const g = agruparChaveamentoPorModalidade([
      cat("altinha", "Q"),
      cat("beach", "Dupla", { presentes: 4 }),
      cat("surf", "Open", { situacao: "em_andamento", presentes: 10 }),
    ]);
    expect(g.map((x) => x.modalidadeSlug)).toEqual(["surf", "beach", "altinha"]);
  });

  test("partida ao vivo (placar parcial) soma na modalidade e põe ela na frente de tudo", () => {
    const g = agruparChaveamentoPorModalidade([
      cat("surf", "Open", { situacao: "em_andamento" }),
      cat("beach", "Dupla", { situacao: "em_andamento", aoVivo: 1 }),
      cat("beach", "Mista", { situacao: "em_andamento", aoVivo: 2 }),
    ]);
    expect(g.map((x) => [x.modalidadeSlug, x.aoVivo])).toEqual([
      ["beach", 3],
      ["surf", 0],
    ]);
  });

  test("sem categorias, lista vazia", () => {
    expect(agruparChaveamentoPorModalidade([])).toEqual([]);
  });
});

describe("resumoModalidade", () => {
  test("singular e plural, sem as partes que são zero", () => {
    expect(resumoModalidade({ categorias: [cat("a", "x")], comSorteio: 1, presentes: 0 })).toBe("1 categoria · 1 sorteada");
    expect(resumoModalidade({ categorias: [cat("a", "x"), cat("a", "y")], comSorteio: 0, presentes: 14 })).toBe("2 categorias · 14 com check-in");
    expect(resumoModalidade({ categorias: [cat("a", "x"), cat("a", "y")], comSorteio: 2, presentes: 9 })).toBe("2 categorias · 2 sorteadas · 9 com check-in");
    expect(resumoModalidade({ categorias: [cat("a", "x")], comSorteio: 0, presentes: 0 })).toBe("1 categoria");
  });
});

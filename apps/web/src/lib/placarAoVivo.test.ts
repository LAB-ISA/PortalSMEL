import type { AoVivoCategoria } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { agruparAoVivoPorModalidade } from "@/lib/placarAoVivo";

const cat = (modalidadeSlug: string, categoriaId: string, situacao: AoVivoCategoria["situacao"], extra: Partial<AoVivoCategoria> = {}): AoVivoCategoria => ({
  categoriaId, categoria: categoriaId, modalidade: modalidadeSlug.toUpperCase(), modalidadeSlug, situacao, campeao: null,
  emAndamento: [], proximas: [], recentes: [], encerradas: 0, total: 3, ...extra,
});

describe("agruparAoVivoPorModalidade", () => {
  test("modalidade com categoria em andamento primeiro; dentro dela, em andamento antes de sorteada e encerrada", () => {
    const g = agruparAoVivoPorModalidade([
      cat("surf", "s1", "encerrado"),
      cat("beach", "b1", "sorteado"),
      cat("beach", "b2", "em_andamento"),
      cat("surf", "s2", "encerrado"),
      cat("volei", "v1", "sorteado"),
    ]);
    expect(g.map((x) => x.modalidadeSlug)).toEqual(["beach", "volei", "surf"]);
    expect(g[0].categorias.map((c) => c.categoriaId)).toEqual(["b2", "b1"]);
    expect(g[0]).toMatchObject({ emAndamento: 1, encerradas: 0 });
    expect(g[2]).toMatchObject({ emAndamento: 0, encerradas: 2 });
  });
});

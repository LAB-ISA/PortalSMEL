import type { AoVivoCategoria, PartidaPublica } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { agruparAoVivoPorModalidade, categoriaAberta, proximaEmDestaque, resumoCategoriaAoVivo } from "@/lib/placarAoVivo";

const partida = (id: string, extra: Partial<PartidaPublica> = {}): PartidaPublica => ({
  id, rotulo: "Semifinal 1", a: "Ana", b: "Bia", placar: null, vencedor: null, situacao: "pronta", estado: "programada",
  finalizadaEm: null, horario: null, quadra: null, ...extra,
});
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

describe("categoriaAberta", () => {
  test("só a em andamento abre sozinha", () => {
    expect(categoriaAberta({ situacao: "em_andamento" })).toBe(true);
    expect(categoriaAberta({ situacao: "encerrado" })).toBe(false);
    expect(categoriaAberta({ situacao: "sorteado" })).toBe(false);
  });
});

describe("próxima partida e resumo", () => {
  test("hora marcada não vira 'em andamento': aparece como próxima", () => {
    const c = cat("beach", "b1", "em_andamento", { proximas: [partida("m1", { horario: "14h", quadra: "Quadra 2" })] });
    expect(proximaEmDestaque(c)?.estado).toBe("programada");
    expect(resumoCategoriaAoVivo(c)).toBe("Próxima: Ana × Bia · 14h · Quadra 2");
  });
  test("com partida marcada em andamento pelo mesário, o resumo diz agora", () => {
    const c = cat("beach", "b1", "em_andamento", { emAndamento: [partida("m1", { estado: "em_andamento" })] });
    expect(resumoCategoriaAoVivo(c)).toBe("Agora: Ana × Bia");
  });
  test("encerrada mostra o campeão; sem próxima, mostra quantas têm placar", () => {
    expect(resumoCategoriaAoVivo(cat("beach", "b1", "encerrado", { campeao: "Ana e Bia" }))).toBe("Campeão: Ana e Bia");
    expect(resumoCategoriaAoVivo(cat("beach", "b1", "em_andamento", { encerradas: 2, total: 3 }))).toBe("2 de 3 partidas com placar");
  });
});

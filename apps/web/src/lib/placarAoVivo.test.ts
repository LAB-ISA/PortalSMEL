import type { AoVivoCategoria } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { agruparAoVivoPorModalidade, telasDoTelao } from "@/lib/placarAoVivo";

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

describe("telasDoTelao", () => {
  const partida = (id: string) => ({ id, rotulo: "Final", a: "A", b: "B", placar: null, vencedor: null, situacao: "em_andamento", estado: "em_andamento", finalizadaEm: null, horario: null, quadra: null });
  const cat = (categoriaId: string, emAndamento: ReturnType<typeof partida>[] = []) =>
    ({ categoriaId, categoria: categoriaId, modalidade: "Vôlei", modalidadeSlug: "volei", situacao: "sorteado", campeao: null, emAndamento, proximas: [], recentes: [], encerradas: 0, total: 1 }) as never;

  test("mostra só o que está acontecendo, uma tela por partida", () => {
    const telas = telasDoTelao([cat("parada"), cat("viva", [partida("p1"), partida("p2")])]);
    expect(telas.map((t) => [t.tipo, t.chave])).toEqual([
      ["partida", "viva-p1"],
      ["partida", "viva-p2"],
    ]);
  });

  test("sem nada acontecendo, passa por todas as categorias", () => {
    expect(telasDoTelao([cat("um"), cat("dois")]).map((t) => t.tipo)).toEqual(["resumo", "resumo"]);
    expect(telasDoTelao([])).toEqual([]);
  });
});

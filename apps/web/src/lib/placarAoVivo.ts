import type { AoVivoCategoria } from "@festival-de-verao/shared-types";

/** Uma modalidade no placar ao vivo, com as categorias dela na ordem da API (em andamento primeiro). */
export interface ModalidadeAoVivo {
  modalidade: string;
  modalidadeSlug: string;
  categorias: AoVivoCategoria[];
  emAndamento: number;
  encerradas: number;
}

const PESO = { em_andamento: 0, sorteado: 1, encerrado: 2 } as const;

/** Junta as categorias por modalidade. Modalidades com categoria em andamento vêm primeiro; encerradas por último. */
export function agruparAoVivoPorModalidade(categorias: AoVivoCategoria[]): ModalidadeAoVivo[] {
  const grupos = new Map<string, ModalidadeAoVivo>();
  for (const c of categorias) {
    const g = grupos.get(c.modalidadeSlug) ?? { modalidade: c.modalidade, modalidadeSlug: c.modalidadeSlug, categorias: [], emAndamento: 0, encerradas: 0 };
    g.categorias.push(c);
    if (c.situacao === "em_andamento") g.emAndamento++;
    if (c.situacao === "encerrado") g.encerradas++;
    grupos.set(c.modalidadeSlug, g);
  }
  const melhor = (g: ModalidadeAoVivo) => Math.min(...g.categorias.map((c) => PESO[c.situacao]));
  return [...grupos.values()]
    .map((g, i) => ({ g, i }))
    .sort((a, b) => melhor(a.g) - melhor(b.g) || a.i - b.i)
    .map(({ g }) => ({ ...g, categorias: [...g.categorias].sort((x, y) => PESO[x.situacao] - PESO[y.situacao]) }));
}

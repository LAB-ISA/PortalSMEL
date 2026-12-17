import type { AoVivoCategoria, BateriaPublica, PartidaPublica } from "@festival-de-verao/shared-types";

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

/** Uma tela do rodízio do telão público. */
export type TelaPublica = { chave: string; c: AoVivoCategoria } & (
  | { tipo: "partida"; partida: PartidaPublica }
  | { tipo: "bateria"; bateria: BateriaPublica }
  | { tipo: "resumo" }
);

/**
 * O que o telão público mostra, uma tela por vez. Havendo coisa acontecendo, só o que está acontecendo (uma tela por
 * partida ou bateria); senão, uma tela por categoria, com o campeão ou o que vem a seguir.
 */
export function telasDoTelao(categorias: AoVivoCategoria[]): TelaPublica[] {
  const agora: TelaPublica[] = categorias.flatMap((c): TelaPublica[] => {
    if (c.prova) {
      const bateria = c.campeao ? undefined : c.prova.baterias.find((b) => b.id === c.prova!.daVez && b.estado === "em_andamento");
      return bateria ? [{ chave: `${c.categoriaId}-${bateria.id}`, c, tipo: "bateria", bateria }] : [];
    }
    return c.emAndamento.map((partida) => ({ chave: `${c.categoriaId}-${partida.id}`, c, tipo: "partida", partida }));
  });
  if (agora.length) return agora;
  return categorias.map((c) => ({ chave: c.categoriaId, c, tipo: "resumo" }));
}

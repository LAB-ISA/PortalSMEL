import type { AoVivoCategoria, PartidaPublica } from "@festival-de-verao/shared-types";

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

/** Categoria em andamento abre sozinha; encerrada e a que ainda não começou ficam fechadas. */
export function categoriaAberta(c: Pick<AoVivoCategoria, "situacao">): boolean {
  return c.situacao === "em_andamento";
}

/**
 * Próxima partida em destaque: a primeira que tem os dois lados definidos. Só "próxima" (com hora e quadra, se houver):
 * ter horário marcado não quer dizer que começou. Em andamento é só o que for iniciado no Controle de Partidas.
 */
export function proximaEmDestaque(c: Pick<AoVivoCategoria, "proximas" | "emAndamento">): PartidaPublica | null {
  return c.proximas[0] ?? null;
}

/** Linha curta que aparece com a categoria fechada. */
export function resumoCategoriaAoVivo(c: AoVivoCategoria): string {
  if (c.situacao === "encerrado") return c.campeao ? `Campeão: ${c.campeao}` : "Encerrado";
  const rolando = c.emAndamento[0];
  if (rolando) return `Ao vivo: ${rolando.a} × ${rolando.b}${rolando.placar ? ` · ${rolando.placar.a} x ${rolando.placar.b}` : ""}`;
  const prox = c.proximas[0];
  const onde = prox ? [prox.horario, prox.quadra].filter(Boolean).join(" · ") : "";
  if (prox) return `Próxima: ${prox.a} × ${prox.b}${onde ? ` · ${onde}` : ""}`;
  return `${c.encerradas} de ${c.total} ${c.total === 1 ? "partida encerrada" : "partidas encerradas"}`;
}

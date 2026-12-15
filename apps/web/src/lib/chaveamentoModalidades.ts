import type { ResumoChaveamento } from "@festival-de-verao/shared-types";

/** Uma modalidade na lista do chaveamento, com as categorias dela e o resumo que aparece fechado. */
export interface ModalidadeChaveamento {
  modalidade: string;
  modalidadeSlug: string;
  categorias: ResumoChaveamento[];
  /** Categorias já sorteadas (sorteado, em andamento ou encerrado). */
  comSorteio: number;
  emAndamento: number;
  /** Partidas com placar parcial agora, somando as categorias. */
  aoVivo: number;
  /** Têm check-in e ainda não foram sorteadas: é o que a organização precisa fazer agora. */
  prontasParaSortear: number;
  presentes: number;
}

/**
 * Junta as categorias por modalidade, na ordem em que a API manda. Modalidades com jogo em andamento vêm primeiro,
 * depois as que têm categoria pronta para sortear; o resto mantém a ordem original.
 */
export function agruparChaveamentoPorModalidade(resumos: ResumoChaveamento[]): ModalidadeChaveamento[] {
  const grupos = new Map<string, ModalidadeChaveamento>();
  for (const r of resumos) {
    const g =
      grupos.get(r.modalidadeSlug) ??
      { modalidade: r.modalidade, modalidadeSlug: r.modalidadeSlug, categorias: [], comSorteio: 0, emAndamento: 0, aoVivo: 0, prontasParaSortear: 0, presentes: 0 };
    g.categorias.push(r);
    if (r.situacao !== "sem_sorteio") g.comSorteio++;
    if (r.situacao === "em_andamento") g.emAndamento++;
    g.aoVivo += r.aoVivo ?? 0;
    if (r.situacao === "sem_sorteio" && r.presentes > 0) g.prontasParaSortear++;
    g.presentes += r.presentes;
    grupos.set(r.modalidadeSlug, g);
  }
  const lista = [...grupos.values()];
  const peso = (g: ModalidadeChaveamento) => (g.aoVivo > 0 ? 0 : g.emAndamento > 0 ? 1 : g.prontasParaSortear > 0 ? 2 : 3);
  return lista.map((g, i) => ({ g, i })).sort((a, b) => peso(a.g) - peso(b.g) || a.i - b.i).map(({ g }) => g);
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Resumo da modalidade fechada: "6 categorias · 2 sorteadas · 14 com check-in". O que é zero não aparece, para não encher. */
export function resumoModalidade(g: Pick<ModalidadeChaveamento, "categorias" | "comSorteio" | "presentes">) {
  return [
    plural(g.categorias.length, "categoria", "categorias"),
    g.comSorteio > 0 && plural(g.comSorteio, "sorteada", "sorteadas"),
    g.presentes > 0 && `${g.presentes} com check-in`,
  ]
    .filter(Boolean)
    .join(" · ");
}

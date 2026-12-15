import { nomesMeses, type ItemAgenda } from "@/lib/portal";
import { ehDoFestival } from "@/lib/temaEvento";

/** No máximo quantos blocos (eventos) cabem num dia da grade; o resto vira "+N eventos". */
export const MAX_BLOCOS_POR_DIA = 3;

export interface BlocoDoDia<T extends ItemAgenda = ItemAgenda> {
  eventoSlug: string;
  /** Nome do evento como aparece no calendário ("Festival de Verão" para o Festival). */
  evento: string;
  festival: boolean;
  cor: string;
  provas: T[];
}

/** Nome curto do evento no calendário. */
export const nomeDoEvento = (item: Pick<ItemAgenda, "evento" | "eventoSlug">) => (ehDoFestival(item) ? "Festival de Verão" : item.evento);

/**
 * Junta as provas de um dia por evento: um bloco por evento, na ordem em que o evento aparece no dia (a agenda já vem
 * em ordem de horário). Assim um evento com muitas provas não esconde os outros do mesmo dia.
 */
export function blocosDoDia<T extends ItemAgenda>(provas: T[]): BlocoDoDia<T>[] {
  const blocos = new Map<string, BlocoDoDia<T>>();
  for (const p of provas) {
    const bloco = blocos.get(p.eventoSlug);
    if (bloco) bloco.provas.push(p);
    else blocos.set(p.eventoSlug, { eventoSlug: p.eventoSlug, evento: nomeDoEvento(p), festival: ehDoFestival(p), cor: p.cor, provas: [p] });
  }
  return [...blocos.values()];
}

/** Os blocos que cabem na célula e quantos eventos ficam para o "+N eventos". */
export function blocosVisiveis<T extends ItemAgenda>(blocos: BlocoDoDia<T>[], max = MAX_BLOCOS_POR_DIA) {
  // Com um a mais do que cabe, o "+1 evento" ocuparia a mesma linha que o próprio bloco: mostra-se o bloco.
  if (blocos.length <= max) return { visiveis: blocos, escondidos: 0 };
  return { visiveis: blocos.slice(0, max - 1), escondidos: blocos.length - (max - 1) };
}

const nProvas = (n: number) => `${n} ${n === 1 ? "prova" : "provas"}`;

/**
 * Rótulo do dia para o painel e leitores de tela: "7 de fevereiro: Festival de Verão, 5 provas; Corrida de Verão, 1 prova".
 * Sem artigo antes do nome ("do", "da"), que dependeria do gênero de cada evento.
 */
export function rotuloDoDia(dataISO: string, blocos: Pick<BlocoDoDia, "evento" | "provas">[]) {
  const dia = Number(dataISO.slice(8, 10));
  const mes = nomesMeses[Number(dataISO.slice(5, 7)) - 1].toLowerCase();
  if (blocos.length === 0) return `${dia} de ${mes}: sem provas`;
  return `${dia} de ${mes}: ${blocos.map((b) => `${b.evento}, ${nProvas(b.provas.length)}`).join("; ")}`;
}

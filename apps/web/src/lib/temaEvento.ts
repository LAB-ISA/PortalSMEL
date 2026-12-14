import { nomesMeses, SLUG_FESTIVAL, type ItemAgenda } from "@/lib/portal";

/**
 * Tema visual de cada evento no calendário. O Festival de Verão tem identidade própria (logo, rosa, roxo e amarelo);
 * os outros eventos ficam no tema do portal, com a cor que já têm.
 */
export type TemaEvento = "festival" | "portal";

export function temaDoEvento(eventoSlug: string): TemaEvento {
  return eventoSlug === SLUG_FESTIVAL ? "festival" : "portal";
}

export const ehDoFestival = (item: Pick<ItemAgenda, "eventoSlug">) => temaDoEvento(item.eventoSlug) === "festival";

/** Resumo de um dia da grade: quantas provas são do Festival e quantas de outros eventos. */
export function resumoDoDia(provas: Pick<ItemAgenda, "eventoSlug">[]) {
  const festival = provas.filter(ehDoFestival).length;
  return { festival, outros: provas.length - festival, tema: (festival > 0 ? "festival" : "portal") as TemaEvento };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Texto do dia para leitores de tela: "12 de janeiro, 2 provas do Festival de Verão e 1 prova de outro evento". */
export function textoDoDia(dataISO: string, provas: Pick<ItemAgenda, "eventoSlug">[]) {
  const dia = Number(dataISO.slice(8, 10));
  const mes = nomesMeses[Number(dataISO.slice(5, 7)) - 1].toLowerCase();
  const { festival, outros } = resumoDoDia(provas);
  const partes = [
    festival > 0 && `${plural(festival, "prova", "provas")} do Festival de Verão`,
    outros > 0 && `${plural(outros, "prova", "provas")} de ${outros === 1 ? "outro evento" : "outros eventos"}`,
  ].filter(Boolean);
  return `${dia} de ${mes}${partes.length ? `, ${partes.join(" e ")}` : ", sem provas"}`;
}

import { numerosDoPlacar, resumoDosSets, type PartidaMinhaChave, type PartidaPublica } from "@festival-de-verao/shared-types";

/** "9h30 · Quadra 2", só com o que já foi definido. Vazio quando não há nada. */
export function quandoOnde(p: { horario: string | null; quadra: string | null }): string {
  return [p.horario, p.quadra].filter(Boolean).join(" · ");
}

/** Placar de uma partida pública: "2 × 1", com o desempate entre parênteses quando houve. */
export function placarTexto(p: Pick<PartidaPublica, "placar">): string {
  if (!p.placar) return "× ";
  const pen = p.placar.penaltis;
  const { a, b } = numerosDoPlacar(p.placar);
  const sets = resumoDosSets(p.placar);
  return `${a} × ${b}${pen ? ` (${pen.a} × ${pen.b} nos pênaltis)` : ""}${sets ? ` · ${sets}` : ""}`;
}

/** Placar do ponto de vista do atleta: "3 × 1", com o desempate quando houve. */
export function placarMeuTexto(p: Pick<PartidaMinhaChave, "placar">): string {
  if (!p.placar) return "";
  const { meu, dele, meuDesempate, deleDesempate, sets } = p.placar;
  if (sets) return `${meu} × ${dele} (${sets})`;
  return `${meu} × ${dele}${meuDesempate !== null && deleDesempate !== null ? ` (${meuDesempate} × ${deleDesempate} nos pênaltis)` : ""}`;
}

/** Hora do placar ao vivo na hora de Brasília ("14:32"). */
export function horaDeBrasilia(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

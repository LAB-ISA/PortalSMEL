import type { StatusDocumentoPessoa } from "@festival-de-verao/shared-types";

/** Funções puras da mesa de documentos do painel: atalhos, filtro por área e navegação na lista. */

export type AcaoAtalho = "aprovar" | "recusar" | "proximo" | "anterior" | "cancelar";

export interface TeclaPressionada {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** `tagName` do elemento com foco. */
  alvo?: string | null;
  /** O foco está num elemento com `contenteditable`. */
  editavel?: boolean;
}

const ATALHOS: Record<string, AcaoAtalho> = { a: "aprovar", r: "recusar", j: "proximo", k: "anterior" };
const CAMPOS = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/** Ação de uma tecla. Com Ctrl/Cmd/Alt ou dentro de campo de texto, só o Esc vale (e nem ele com modificador). */
export function acaoDoAtalho(t: TeclaPressionada): AcaoAtalho | null {
  if (t.ctrlKey || t.metaKey || t.altKey) return null;
  if (t.key === "Escape") return "cancelar";
  if (t.editavel || (t.alvo && CAMPOS.has(t.alvo.toUpperCase()))) return null;
  return ATALHOS[t.key.toLowerCase()] ?? null;
}

/** Áreas (modalidades ou projetos) que aparecem nos documentos, sem repetir, em ordem alfabética. */
export function areasDosDocumentos(docs: { areas: string[] }[]): string[] {
  return [...new Set(docs.flatMap((d) => d.areas))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filtrarDocumentos<T extends { status: StatusDocumentoPessoa; areas: string[] }>(
  docs: T[],
  status: StatusDocumentoPessoa,
  area: string | null,
): T[] {
  return docs.filter((d) => d.status === status && (!area || d.areas.includes(area)));
}

/** Id do vizinho na lista (passo 1 = próximo, -1 = anterior). Para nas pontas; sem seleção válida, vai ao primeiro. */
export function vizinho(ids: string[], atual: string | null, passo: 1 | -1): string | null {
  const i = atual ? ids.indexOf(atual) : -1;
  if (i < 0) return ids[0] ?? null;
  return ids[Math.min(Math.max(i + passo, 0), ids.length - 1)];
}

/** Quem fica selecionado quando o documento `id` sai da lista: o seguinte, ou o anterior se era o último. */
export function aposSair(ids: string[], id: string): string | null {
  const i = ids.indexOf(id);
  const resto = ids.filter((x) => x !== id);
  if (i < 0) return resto[0] ?? null;
  return resto[i] ?? resto[i - 1] ?? null;
}

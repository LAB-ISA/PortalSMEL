/**
 * Atalhos de teclado da mesa de documentos. A função é pura (recebe a tecla e o contexto, devolve a ação) para poder
 * ser testada sem montar a tela; o componente só liga o resultado às ações.
 */

export type AcaoAtalho =
  | { tipo: "aprovar" }
  | { tipo: "recusar" }
  | { tipo: "confirmarRecusa" }
  | { tipo: "cancelarRecusa" }
  | { tipo: "proximo" }
  | { tipo: "anterior" }
  | { tipo: "motivo"; indice: number }
  | { tipo: "abrirArquivo" };

export interface TeclaPressionada {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Nome da tag de onde veio a tecla (INPUT, SELECT, TEXTAREA…). */
  alvo?: string;
  /** O alvo é um campo editável (contenteditable). */
  editavel?: boolean;
}

export interface ContextoAtalho {
  recusando: boolean;
  temSelecionado: boolean;
  /** Só documentos "para analisar" podem ser aprovados ou recusados pelo atalho. */
  podeAvaliar: boolean;
  salvando: boolean;
  totalMotivos: number;
}

/** Motivos prontos da recusa, na ordem das teclas 1, 2, 3… */
export const MOTIVOS_RECUSA = [
  "Arquivo ilegível ou desfocado",
  "Não é o documento pedido",
  "Documento cortado ou sem o verso",
  "Nome não confere com o cadastro",
  "Fora da validade",
  "Falta assinatura",
];

/** Lista para a legenda na tela; a ordem é a de uso mais comum. */
export const LEGENDA_ATALHOS: { teclas: string[]; acao: string }[] = [
  { teclas: ["A"], acao: "aprovar" },
  { teclas: ["R"], acao: "recusar" },
  { teclas: ["1", "…", String(MOTIVOS_RECUSA.length)], acao: "escolher o motivo da recusa" },
  { teclas: ["Enter"], acao: "confirmar a recusa" },
  { teclas: ["Esc"], acao: "desistir da recusa" },
  { teclas: ["J", "↓"], acao: "próximo" },
  { teclas: ["K", "↑"], acao: "anterior" },
  { teclas: ["O"], acao: "abrir o arquivo" },
];

const CAMPOS = new Set(["INPUT", "SELECT", "TEXTAREA"]);

export function acaoDoAtalho(t: TeclaPressionada, ctx: ContextoAtalho): AcaoAtalho | null {
  // Ctrl+C, Cmd+R etc. são do navegador: a mesa não mexe neles.
  if (t.ctrlKey || t.metaKey || t.altKey) return null;
  const tecla = t.key.length === 1 ? t.key.toLowerCase() : t.key;
  const emCampo = Boolean(t.editavel || (t.alvo && CAMPOS.has(t.alvo.toUpperCase())));

  if (ctx.recusando) {
    // No formulário da recusa: Esc desiste e Enter confirma, mesmo com o foco no campo de observação.
    if (tecla === "Escape") return { tipo: "cancelarRecusa" };
    if (tecla === "Enter" && !ctx.salvando && t.alvo?.toUpperCase() !== "TEXTAREA") return { tipo: "confirmarRecusa" };
    if (emCampo) return null;
    const n = Number(tecla);
    if (Number.isInteger(n) && n >= 1 && n <= ctx.totalMotivos) return { tipo: "motivo", indice: n - 1 };
    return null;
  }

  // Fora da recusa, digitar num campo (ex.: busca) nunca dispara atalho.
  if (emCampo) return null;

  switch (tecla) {
    case "j":
    case "ArrowDown":
      return { tipo: "proximo" };
    case "k":
    case "ArrowUp":
      return { tipo: "anterior" };
    case "o":
      return ctx.temSelecionado ? { tipo: "abrirArquivo" } : null;
    case "a":
      return ctx.temSelecionado && ctx.podeAvaliar && !ctx.salvando ? { tipo: "aprovar" } : null;
    case "r":
      return ctx.temSelecionado && ctx.podeAvaliar && !ctx.salvando ? { tipo: "recusar" } : null;
    default:
      return null;
  }
}

/** Índice do vizinho na lista, sem dar a volta (no fim, fica no último). */
export function vizinho(ids: string[], atual: string | null, passo: 1 | -1): string | null {
  if (ids.length === 0) return null;
  const i = atual ? ids.indexOf(atual) : -1;
  if (i === -1) return ids[passo === 1 ? 0 : ids.length - 1];
  return ids[Math.min(ids.length - 1, Math.max(0, i + passo))];
}

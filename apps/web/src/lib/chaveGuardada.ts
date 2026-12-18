import type { ChaveamentoAdmin } from "@festival-de-verao/shared-types";

const CHAVE = "smel-chaves-v1";
const MAX_CATEGORIAS = 15;

interface Guardada {
  categoriaId: string;
  em: number;
  chave: ChaveamentoAdmin;
}

const versaoDa = (c: ChaveamentoAdmin, partidaId: string) => c.registros?.[partidaId]?.versao ?? 0;

function ler(armazem: Pick<Storage, "getItem">): Guardada[] {
  try {
    const bruto = JSON.parse(armazem.getItem(CHAVE) ?? "[]") as unknown;
    return Array.isArray(bruto) ? bruto.filter((g): g is Guardada => !!g && typeof g.categoriaId === "string" && typeof g.chave === "object") : [];
  } catch {
    return [];
  }
}

/**
 * Guarda a chave mais recente que a tela recebeu (as das últimas categorias abertas). Quando a página aberta sem sinal
 * vem da cópia do serviço, que é do dia em que foi baixada, isto devolve o que a tela viu por último.
 */
export function guardarChave(chave: ChaveamentoAdmin, armazem: Pick<Storage, "getItem" | "setItem"> = localStorage, agora = Date.now()): void {
  try {
    const outras = ler(armazem).filter((g) => g.categoriaId !== chave.categoriaId);
    const todas = [{ categoriaId: chave.categoriaId, em: agora, chave }, ...outras].sort((a, b) => b.em - a.em).slice(0, MAX_CATEGORIAS);
    armazem.setItem(CHAVE, JSON.stringify(todas));
  } catch {
    // aparelho cheio ou bloqueado: a tela continua com o que recebeu
  }
}

/** A chave guardada só vale se tiver visto a partida mais adiante do que a página carregada. */
export function chaveMaisNova(inicial: ChaveamentoAdmin, partidaId: string, armazem: Pick<Storage, "getItem"> = localStorage): ChaveamentoAdmin {
  const guardada = ler(armazem).find((g) => g.categoriaId === inicial.categoriaId)?.chave;
  return guardada && versaoDa(guardada, partidaId) > versaoDa(inicial, partidaId) ? guardada : inicial;
}

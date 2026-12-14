import { COMENTARIO_AVALIACAO_MAX, NOTA_AVALIACAO_MAX, NOTA_AVALIACAO_MIN } from "@festival-de-verao/shared-types";

/** Pesquisa de satisfação depois da prova: leitura do formulário e números do resumo do painel. */

export const ROTULO_NOTA: Record<number, string> = { 1: "Muito ruim", 2: "Ruim", 3: "Regular", 4: "Boa", 5: "Ótima" };

export function lerAvaliacao(v: { nota: string; comentario: string }): { nota: number; comentario?: string } | { erro: string } {
  const nota = Number(v.nota);
  if (!v.nota || !Number.isInteger(nota) || nota < NOTA_AVALIACAO_MIN || nota > NOTA_AVALIACAO_MAX) {
    return { erro: "Escolha uma nota de 1 a 5." };
  }
  const comentario = v.comentario.trim();
  if (comentario.length > COMENTARIO_AVALIACAO_MAX) return { erro: `O comentário pode ter até ${COMENTARIO_AVALIACAO_MAX} caracteres.` };
  return comentario ? { nota, comentario } : { nota };
}

/** Parte do todo em %, arredondada; null quando não há base. */
export function percentual(parte: number, total: number): number | null {
  return total > 0 ? Math.round((parte / total) * 100) : null;
}

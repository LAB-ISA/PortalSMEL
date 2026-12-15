import { chaveNome, type FaseMataMata, type Grupo, type Resultado } from "@festival-de-verao/shared-types";

/**
 * Corpo do `PUT /admin/categorias/:id/resultado`. A classificação vai só com posição e nome: `ligado` (e o
 * `inscricaoId`, que nem chega ao front) são do servidor, e a API recusa campo a mais.
 */
export function corpoDoResultado(
  r: Resultado,
  publicado: boolean,
): { classificacao: { posicao: number; nome: string }[]; grupos: Grupo[] | null; mataMata: FaseMataMata[] | null; publicado: boolean } {
  return {
    classificacao: r.classificacao.map(({ posicao, nome }) => ({ posicao, nome })),
    grupos: r.grupos,
    mataMata: r.mataMata,
    publicado,
  };
}

/** Sinal ao lado do colocado: está entre os inscritos (entra no histórico) ou é de fora. Vazio: nada. */
export function marcaDoNome(nome: string, inscritos: string[]): "inscrito" | "fora" | null {
  if (!nome.trim()) return null;
  const k = chaveNome(nome);
  return inscritos.some((i) => chaveNome(i) === k) ? "inscrito" : "fora";
}

/**
 * Resultado de uma categoria para o editor do painel: o gravado ou um vazio, sempre com os inscritos confirmados da
 * categoria (vêm à parte, `GET /admin/resultados/inscritos`, porque categoria sem resultado também precisa deles).
 */
export function resultadoParaEditar(
  existente: Resultado | undefined,
  base: Pick<Resultado, "eventoSlug" | "modalidadeSlug" | "categoriaId" | "categoria">,
  inscritos: Record<string, string[]>,
): Resultado {
  const resultado = existente ?? { ...base, publicado: false, classificacao: [], grupos: null, mataMata: null };
  return { ...resultado, inscritos: inscritos[base.categoriaId] ?? [] };
}

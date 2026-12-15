import { TAMANHO_MAX_FOTO_GALERIA } from "@festival-de-verao/shared-types";

/** Envio em lote da galeria no painel: uma foto por vez, e o resumo no fim diz quais falharam. */

export type ResultadoEnvio = { nome: string } & ({ ok: true } | { erro: string });

export function textoProgresso(feitas: number, total: number): string {
  return `Enviando ${feitas} de ${total}…`;
}

export function resumoEnvio(resultados: ResultadoEnvio[]): string {
  const enviadas = resultados.filter((r) => "ok" in r).length;
  const falhas = resultados.filter((r): r is { nome: string; erro: string } => "erro" in r);
  const inicio =
    enviadas === 0 ? "Nenhuma foto enviada." : enviadas === 1 ? "1 foto enviada." : `${enviadas} fotos enviadas.`;
  if (falhas.length === 0) return inicio;
  const lista = falhas.map((f) => `${f.nome} (${f.erro})`).join("; ");
  return `${inicio} ${falhas.length} ${falhas.length === 1 ? "não foi" : "não foram"}: ${lista}`;
}

/**
 * Confere a foto já reduzida antes de mandar. Acima do limite a API recusaria, e acima de 11 MB o próprio Next derruba o
 * envio com um erro genérico; assim a pessoa sabe qual foto e por quê.
 */
export function problemaDaFoto(arquivo: { size: number }): string | null {
  if (arquivo.size > TAMANHO_MAX_FOTO_GALERIA) return "passa de 5 MB mesmo depois de reduzida; use uma foto menor.";
  return null;
}

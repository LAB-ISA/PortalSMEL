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

/** Criação de várias categorias de uma vez: um nome por linha, com os mesmos ajustes. */

export const MAXIMO_LOTE = 30;
const LIMITE_NOME = 120;

/** Nomes da caixa de texto (um por linha), já limpos, ou o erro para mostrar. */
export function nomesDaLista(texto: string): { nomes: string[] } | { erro: string } {
  const nomes = texto
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (nomes.length === 0) return { erro: "Informe o nome da categoria." };
  if (nomes.length > MAXIMO_LOTE) return { erro: `Crie no máximo ${MAXIMO_LOTE} categorias de uma vez.` };
  const vistos = new Set<string>();
  for (const nome of nomes) {
    if (nome.length < 2) return { erro: `O nome "${nome}" é curto demais (mínimo 2 letras).` };
    const chave = nome.toLocaleLowerCase("pt-BR");
    if (vistos.has(chave)) return { erro: `O nome "${chave}" aparece mais de uma vez.` };
    vistos.add(chave);
  }
  return { nomes };
}

/** Nome sugerido ao duplicar uma categoria. */
export function nomeDaCopia(nome: string): string {
  const sufixo = " (cópia)";
  return `${nome.slice(0, LIMITE_NOME - sufixo.length)}${sufixo}`;
}

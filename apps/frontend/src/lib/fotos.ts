/** Regras das fotos que a organização envia pelo painel (capas de eventos, projetos e notícias). */

export const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"] as const;
export const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;
export const LIMITE_DESCRICAO_FOTO = 160;

/** Confere tipo e tamanho do arquivo. Devolve a mensagem de erro, ou nada se estiver tudo certo. */
export function validarFoto(arquivo: { type: string; size: number }): string | undefined {
  if (!(TIPOS_FOTO as readonly string[]).includes(arquivo.type)) return "Envie uma foto em JPG, PNG ou WebP.";
  if (arquivo.size <= 0) return "O arquivo está vazio.";
  if (arquivo.size > LIMITE_FOTO_BYTES) return "A foto passa de 5 MB. Reduza o tamanho e tente de novo.";
  return undefined;
}

/** A descrição vira o texto alternativo da foto, lido por quem usa leitor de tela. */
export function validarDescricaoFoto(texto: string): string | undefined {
  const limpo = texto.trim();
  if (!limpo) return "Descreva a foto para quem usa leitor de tela.";
  if (limpo.length > LIMITE_DESCRICAO_FOTO) return `Use no máximo ${LIMITE_DESCRICAO_FOTO} caracteres.`;
  return undefined;
}

/** Foto de cada página do site enquanto a organização não trocar pelo painel (/admin/fotos). */
export const FOTO_PADRAO = {
  eventos: "/fotos/eventos-wsl-de-cima.webp",
  projetos: "/fotos/projetos-futevolei.webp",
  noticias: "/fotos/noticias-praia-itauna.webp",
  calendario: "/fotos/calendario-canoagem-largada.webp",
  resultados: "/fotos/resultados-bodysurf.webp",
} as const;

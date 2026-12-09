/** Regras para reduzir a foto do documento no navegador antes do envio (menos erro de "arquivo grande demais"). */

export const LADO_MAXIMO = 2000;
export const LIMITE_SEM_REDUZIR = 1.5 * 1024 * 1024;
export const QUALIDADE_JPEG = 0.82;
const ACEITOS_PELA_API = ["image/jpeg", "image/png", "image/webp"];

/** Imagem que o navegador consegue desenhar (PDF e SVG não passam pela redução). */
export function podeSerFoto(tipo: string): boolean {
  return tipo.startsWith("image/") && tipo !== "image/svg+xml";
}

/**
 * Tamanho final da foto, ou null quando ela pode ir como está (leve, até 2000 px e num formato que a API aceita).
 * Nunca aumenta a imagem.
 */
export function planoDeReducao(
  arquivo: { type: string; size: number },
  dimensoes: { largura: number; altura: number },
): { largura: number; altura: number } | null {
  const maior = Math.max(dimensoes.largura, dimensoes.altura);
  const aceito = ACEITOS_PELA_API.includes(arquivo.type);
  if (aceito && arquivo.size <= LIMITE_SEM_REDUZIR && maior <= LADO_MAXIMO) return null;
  const escala = Math.min(1, LADO_MAXIMO / maior);
  return { largura: Math.round(dimensoes.largura * escala), altura: Math.round(dimensoes.altura * escala) };
}

export function nomeJpeg(nome: string): string {
  return `${nome.replace(/\.[^.]+$/, "")}.jpg`;
}

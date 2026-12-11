const BASE_INTERNA = "http://interno.invalid";

/**
 * Para onde ir depois do login. Só aceita caminho interno ("/algo"); "//site", "/\site", URL completa, vazio ou
 * qualquer caractere de controle (o navegador remove tab e quebra de linha, e "/\t/site" viraria "//site") caem no
 * padrão. Evita redirecionamento aberto via ?volta=.
 */
export function destinoSeguro(volta: string | null | undefined, padrao = "/minha-conta"): string {
  if (!volta || !volta.startsWith("/") || volta.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(volta)) return padrao;
  const url = new URL(volta, BASE_INTERNA);
  return url.origin === BASE_INTERNA ? url.pathname + url.search + url.hash : padrao;
}

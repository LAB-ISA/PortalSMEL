/**
 * Para onde ir depois do login. Só aceita caminho interno ("/algo"); "//site", "/\site", URL completa ou vazio
 * caem no padrão. Evita redirecionamento aberto via ?volta=.
 */
export function destinoSeguro(volta: string | null | undefined, padrao = "/minha-conta"): string {
  if (!volta || !volta.startsWith("/") || volta.startsWith("//") || volta.startsWith("/\\")) return padrao;
  return volta;
}

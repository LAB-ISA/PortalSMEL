/** Nome que o back dá às imagens públicas: `<uuid>.webp`. Qualquer outra coisa nem chega à API. */
const NOME_ARQUIVO_PUBLICO = /^[0-9a-f-]{36}\.webp$/;

export function nomeArquivoPublicoValido(nome: string): boolean {
  return NOME_ARQUIVO_PUBLICO.test(nome);
}

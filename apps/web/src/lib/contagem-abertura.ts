const UM_DIA = 24 * 60 * 60 * 1000;

/**
 * Quanto falta para a inscrição abrir, para a página se atualizar sozinha na hora. `null` quando já abriu ou quando
 * falta mais de 24 h (ninguém deixa a página aberta tanto tempo, e o navegador não agenda tão longe).
 */
export function msAteAbrir(abreEm: string, agora: number): number | null {
  const falta = new Date(abreEm).getTime() - agora;
  return falta > 0 && falta <= UM_DIA ? falta : null;
}

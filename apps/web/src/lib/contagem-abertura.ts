const UM_DIA = 24 * 60 * 60 * 1000;
const FOLGA_MAX = 3_000;
const INTERVALO_NOVA_TENTATIVA = 4_000;
export const MAX_TENTATIVAS = 10;

/**
 * Quando a página aberta pede ao servidor a versão nova, na hora da abertura das inscrições.
 * - Primeira tentativa: 1 s depois da hora, mais uma folga sorteada de até 3 s (`sorteio` de 0 a 1), para milhares de
 *   navegadores não baterem no servidor no mesmo segundo.
 * - Se a página continua fechada depois da hora (relógio do aparelho adiantado, por exemplo), tenta de novo a cada
 *   4 s, até `MAX_TENTATIVAS`.
 * - `null`: não agenda (falta mais de 24 h, escolha nossa: ninguém deixa a página aberta tanto tempo; ou acabaram as tentativas).
 */
export function atrasoDaTentativa(abreEm: string, agora: number, tentativa: number, sorteio: number): number | null {
  if (tentativa >= MAX_TENTATIVAS) return null;
  const falta = new Date(abreEm).getTime() - agora;
  if (falta > UM_DIA) return null;
  if (tentativa > 0) return INTERVALO_NOVA_TENTATIVA;
  return Math.max(falta, 0) + 1_000 + Math.round(sorteio * FOLGA_MAX);
}

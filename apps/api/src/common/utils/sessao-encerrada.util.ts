/**
 * Um token (JWT) deixa de valer quando foi emitido antes da última troca de senha ou do último "sair de todos os
 * aparelhos". O `iat` vem em segundos.
 */
export function sessaoEncerrada(iat: number | undefined, ...marcos: (Date | null | undefined)[]): boolean {
  const limite = Math.max(0, ...marcos.map((d) => (d ? Math.floor(d.getTime() / 1000) : 0)));
  if (limite === 0) return false;
  return !iat || iat < limite;
}

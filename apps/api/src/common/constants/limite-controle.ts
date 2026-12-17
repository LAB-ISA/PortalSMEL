/**
 * Limite das rotas que o Controle de Partidas e o telão chamam sem parar (conferir a cada 5 s, sinal do responsável, um
 * pedido por ponto). Com o limite geral (60/min), poucos aparelhos no mesmo Wi-Fi já seriam recusados no meio do jogo.
 */
export const LIMITE_CONTROLE = {
  default: { limit: 600, ttl: 60_000 },
  ip: { limit: 1_200, ttl: 60_000 },
};

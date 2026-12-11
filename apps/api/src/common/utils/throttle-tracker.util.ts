export function extrairIpRequisicao(req: Record<string, unknown>): string {
  const ips = req.ips;
  if (Array.isArray(ips) && typeof ips[0] === 'string' && ips[0]) {
    return ips[0];
  }
  if (typeof req.ip === 'string' && req.ip) {
    return req.ip;
  }
  return 'unknown';
}

/**
 * Rastreia por IP + e-mail normalizado quando o payload traz `email` (rotas de auth/cadastro).
 * Mantém o teto estrito por conta (ex.: 10 tentativas / 15 min) sem que pessoas diferentes
 * atrás do mesmo NAT ou do SSR do Next bloqueiem umas às outras; o throttler `ip` continua
 * limitando volume bruto por IP contra credential stuffing.
 */
export function rastrearPorIpEConta(req: Record<string, unknown>): string {
  const ip = extrairIpRequisicao(req);
  const body = req.body as Record<string, unknown> | undefined;
  const email =
    typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) return ip;
  return `${ip}:${email.slice(0, 180)}`;
}

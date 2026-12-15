/**
 * Variáveis que só existem para os testes automatizados. Em produção elas seriam perigosas:
 * - MAIL_CAPTURA_ARQUIVO grava os e-mails (links de troca de senha, códigos do painel) num arquivo em vez de enviar;
 * - THROTTLE_LIMIT afrouxa o limite de pedidos por minuto.
 */
const SO_PARA_TESTES = ['MAIL_CAPTURA_ARQUIVO', 'THROTTLE_LIMIT'] as const;

/** Com NODE_ENV=production e alguma delas preenchida, a API não sobe (melhor parar do que rodar desprotegida). */
export function conferirVariaveisDeProducao(env: Record<string, string | undefined>): void {
  if (env.NODE_ENV !== 'production') return;
  const preenchidas = SO_PARA_TESTES.filter((nome) => (env[nome] ?? '').trim() !== '');
  if (preenchidas.length > 0) {
    throw new Error(
      `${preenchidas.join(' e ')} só pode ser usada nos testes. Apague do .env de produção e suba de novo.`,
    );
  }
}

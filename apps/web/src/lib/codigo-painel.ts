/**
 * Código por e-mail do login do painel: a pessoa pode colar com espaço ou hífen ("123 456", "123-456"). Devolve os 6
 * dígitos (com os zeros à esquerda) ou null se não forem exatamente 6.
 */
export function normalizarCodigo(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "");
  return /^\d{6}$/.test(digitos) ? digitos : null;
}

/** Mensagem da tela de entrar quando o código venceu (`/entrar?codigo=vencido`). */
export const MENSAGEM_CODIGO_VENCIDO = "O código venceu. Entre de novo com sua senha.";

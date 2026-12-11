/** Senhas do painel: a provisória que a administração passa ao gestor e a troca que ele faz no primeiro acesso. */

// Sem 0/O, 1/l/I: a senha é ditada ou copiada à mão.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function gerarSenhaProvisoria(tamanho = 12): string {
  const sorteio = new Uint32Array(tamanho);
  crypto.getRandomValues(sorteio);
  return Array.from(sorteio, (n) => ALFABETO[n % ALFABETO.length]).join("");
}

export const MINIMO_SENHA = 8;

/** Erros por campo (`senhaAtual`, `novaSenha`, `confirmacao`); objeto vazio quando está tudo certo. */
export function validarTrocaDeSenha({ atual, nova, confirmacao }: { atual: string; nova: string; confirmacao: string }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!atual) erros.senhaAtual = "Informe a senha atual.";
  if (nova.length < MINIMO_SENHA) erros.novaSenha = `Use pelo menos ${MINIMO_SENHA} caracteres.`;
  else if (nova === atual) erros.novaSenha = "A senha nova precisa ser diferente da atual.";
  if (nova !== confirmacao) erros.confirmacao = "As duas senhas não são iguais.";
  return erros;
}

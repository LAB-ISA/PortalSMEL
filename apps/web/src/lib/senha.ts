import { problemaDaSenha, SENHA_MIN } from "@festival-de-verao/shared-types";

/** Senhas do painel: a provisória que a administração passa ao gestor e a troca que ele faz no primeiro acesso. */

// Sem 0/O, 1/l/I: a senha é ditada ou copiada à mão.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Sorteia até sair uma com letra e número (a regra de senha exige os dois; quase sempre na primeira). */
export function gerarSenhaProvisoria(tamanho = 12): string {
  for (;;) {
    const sorteio = new Uint32Array(tamanho);
    crypto.getRandomValues(sorteio);
    const senha = Array.from(sorteio, (n) => ALFABETO[n % ALFABETO.length]).join("");
    if (problemaDaSenha(senha) === null) return senha;
  }
}

export const MINIMO_SENHA = SENHA_MIN;

/** Erros por campo (`senhaAtual`, `novaSenha`, `confirmacao`); objeto vazio quando está tudo certo. */
export function validarTrocaDeSenha({ atual, nova, confirmacao }: { atual: string; nova: string; confirmacao: string }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!atual) erros.senhaAtual = "Informe a senha atual.";
  const problema = problemaDaSenha(nova);
  if (problema) erros.novaSenha = problema;
  else if (nova === atual) erros.novaSenha = "A senha nova precisa ser diferente da atual.";
  if (nova !== confirmacao) erros.confirmacao = "As duas senhas não são iguais.";
  return erros;
}

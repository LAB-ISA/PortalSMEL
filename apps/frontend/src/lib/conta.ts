/** Regras da área "Minha conta" (dados pessoais do participante). */

export interface DadosPessoais {
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
}

export type ErrosDados = Partial<Record<keyof DadosPessoais, string>>;

/** CPF para mostrar na tela: só os 3 primeiros e os 2 últimos dígitos. */
export function mascararCpf(cpf: string): string {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return "***.***.***-**";
  return `${d.slice(0, 3)}.***.***-${d.slice(9)}`;
}

/** Confere os dados que a pessoa pode editar. Devolve só os campos com erro. */
export function validarDadosPessoais(dados: DadosPessoais): ErrosDados {
  const erros: ErrosDados = {};
  if (dados.nome.trim().split(/\s+/).filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email.trim())) erros.email = "Informe um e-mail válido.";
  const digitos = dados.telefone.replace(/\D/g, "").length;
  if (digitos !== 10 && digitos !== 11) erros.telefone = "Informe o telefone com DDD.";
  if (!dados.cidade.trim()) erros.cidade = "Informe sua cidade.";
  return erros;
}

/** Regras da área "Minha conta" (dados pessoais, cadastro e dependentes). */

import type { Genero } from "@festival-de-verao/shared-types";

export const rotuloGenero: Record<Genero, string> = {
  FEMININO: "Feminino",
  MASCULINO: "Masculino",
  OUTRO: "Outro",
  NAO_INFORMADO: "Prefiro não dizer",
};

/** O que a pessoa edita em "Meus dados". E-mail, CPF e nascimento só a Secretaria corrige. */
export interface DadosPessoais {
  nome: string;
  telefone: string;
  cidade: string;
  /** Opcional. */
  bairro: string;
  genero: Genero | "";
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
  const digitos = dados.telefone.replace(/\D/g, "").length;
  if (digitos !== 10 && digitos !== 11) erros.telefone = "Informe o telefone com DDD.";
  if (!dados.cidade.trim()) erros.cidade = "Informe sua cidade.";
  return erros;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** CPF com dígitos verificadores certos (aceita com ou sem máscara; recusa todos os dígitos iguais). */
export function validarCpf(cpf: string): boolean {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

/** Aplica máscara progressiva dd/mm/aaaa enquanto a pessoa digita. */
export function aplicarMascaraData(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** Aplica máscara progressiva 000.000.000-00 enquanto a pessoa digita. */
export function aplicarMascaraCpf(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Aplica máscara progressiva (00) 00000-0000 ou (00) 0000-0000. */
export function aplicarMascaraTelefone(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** "dd/mm/aaaa" (ou "ddmmaaaa") para "aaaa-mm-dd"; null se o formato estiver errado ou a data não existir. */
export function dataBrParaIso(texto: string): string | null {
  const m = /^(\d{2})\/?(\d{2})\/?(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const [, dia, mes, ano] = m;
  const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
  if (data.getUTCFullYear() !== Number(ano) || data.getUTCMonth() !== Number(mes) - 1 || data.getUTCDate() !== Number(dia)) {
    return null;
  }
  return `${ano}-${mes}-${dia}`;
}

/** Idade completa em `hoje` para um nascimento "aaaa-mm-dd". */
export function idadeEm(iso: string, hoje: Date): number {
  const [ano, mes, dia] = iso.split("-").map(Number);
  let idade = hoje.getFullYear() - ano;
  if (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) idade--;
  return idade;
}

export interface DadosCadastro {
  nome: string;
  email: string;
  cpf: string;
  nascimento: string;
  senha: string;
}

export function validarCadastro(d: DadosCadastro, hoje = new Date()): Partial<Record<keyof DadosCadastro, string>> {
  const erros: Partial<Record<keyof DadosCadastro, string>> = {};
  if (d.nome.trim().split(/\s+/).filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
  if (!EMAIL.test(d.email.trim())) erros.email = "Informe um e-mail válido.";
  if (!validarCpf(d.cpf)) erros.cpf = "Informe um CPF válido.";
  const iso = dataBrParaIso(d.nascimento);
  if (!iso || iso > hoje.toISOString().slice(0, 10)) erros.nascimento = "Informe a data no formato dd/mm/aaaa.";
  else if (idadeEm(iso, hoje) < 18) erros.nascimento = "A conta é para maiores de 18 anos. Menores participam como dependentes.";
  if (d.senha.length < 8 || !/[A-Za-z]/.test(d.senha) || !/\d/.test(d.senha)) {
    erros.senha = "A senha precisa ter 8 caracteres ou mais, com letras e números.";
  }
  return erros;
}

/** "aaaa-mm-dd" para "dd/mm/aaaa". */
export function formatarDataIso(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export interface DadosDependente {
  nome: string;
  cpf: string;
  nascimento: string;
  genero: Genero | "";
}

export function validarDependente(d: DadosDependente, hoje = new Date()): Partial<Record<keyof DadosDependente, string>> {
  const erros: Partial<Record<keyof DadosDependente, string>> = {};
  if (d.nome.trim().split(/\s+/).filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
  if (!validarCpf(d.cpf)) erros.cpf = "Informe um CPF válido.";
  const iso = dataBrParaIso(d.nascimento);
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  if (!iso) erros.nascimento = "Informe a data no formato dd/mm/aaaa.";
  else if (iso > hojeIso) erros.nascimento = "A data não pode ser no futuro.";
  return erros;
}

/** "22998765432" para "(22) 99876-5432"; o que não reconhece volta igual. */
export function formatarTelefone(digitos: string): string {
  const m = /^(\d{2})(\d{4,5})(\d{4})$/.exec(digitos);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
}

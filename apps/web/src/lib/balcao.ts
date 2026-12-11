import { validarCpf } from "./conta";

/** Funções puras da inscrição no balcão (painel). */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function idade(nascimento: string, hoje: Date): number {
  const [a, m, d] = nascimento.split("-").map(Number);
  let anos = hoje.getUTCFullYear() - a;
  if (hoje.getUTCMonth() + 1 < m || (hoje.getUTCMonth() + 1 === m && hoje.getUTCDate() < d)) anos -= 1;
  return anos;
}

/** Erros por campo da conta nova (mesmas regras da API); objeto vazio quando está tudo certo. */
export function validarPessoaBalcao(
  p: { nomeCompleto: string; cpf: string; dataNascimento: string; email: string },
  hoje = new Date(),
): Record<string, string> {
  const erros: Record<string, string> = {};
  if (p.nomeCompleto.trim().split(/\s+/).length < 2) erros.nomeCompleto = "Informe nome e sobrenome.";
  if (!validarCpf(p.cpf)) erros.cpf = "Informe um CPF válido.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dataNascimento)) erros.dataNascimento = "Informe a data de nascimento.";
  else if (idade(p.dataNascimento, hoje) < 18) erros.dataNascimento = "No balcão, a conta é de um adulto (18 anos ou mais).";
  if (p.email.trim() && !EMAIL.test(p.email.trim())) erros.email = "Informe um e-mail válido ou deixe em branco.";
  return erros;
}

export interface GrupoCategorias {
  modalidade: string;
  categorias: { id: string; rotulo: string }[];
}

/** Categorias para o seletor, agrupadas por modalidade. Dupla e equipe avisam que os outros atletas entram pelo link. */
export function gruposDeCategorias(
  modalidades: { id: string; nome: string; categorias: { id: string; nome: string; atletasMax: number }[] }[],
  permitidas: Set<string>,
): GrupoCategorias[] {
  return modalidades
    .filter((m) => permitidas.has(m.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map((m) => ({
      modalidade: m.nome,
      categorias: m.categorias.map((c) => ({
        id: c.id,
        rotulo:
          c.atletasMax === 1
            ? c.nome
            : c.atletasMax === 2
              ? `${c.nome} (dupla: o parceiro entra pelo link)`
              : `${c.nome} (equipe: os outros entram pelo link)`,
      })),
    }));
}

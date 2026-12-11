import path from "node:path";

/** Sessões gravadas pelo projeto `setup` (git-ignored). */
export const SESSAO_USUARIO = path.join(__dirname, ".auth/usuario.json");
export const SESSAO_ADMIN = path.join(__dirname, ".auth/admin.json");
export const SEM_SESSAO = { cookies: [], origins: [] };

export const MARINA = { email: "marina.costa@email.com", senha: "festival2027" };
export const CARLA = { email: "carla.menezes@organizacao.exemplo", senha: "painel2027", nome: "Carla Menezes" };

/** CPF válido e aleatório, para cadastros que não podem repetir entre execuções. */
export function gerarCpf(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (base.every((d) => d === base[0])) base[0] = (base[0] + 1) % 10;
  const digito = (nums: number[]) => {
    const soma = nums.reduce((s, n, i) => s + n * (nums.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  const d1 = digito(base);
  const d2 = digito([...base, d1]);
  return [...base, d1, d2].join("");
}

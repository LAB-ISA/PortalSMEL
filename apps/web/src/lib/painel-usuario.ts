import type { AdminLogado } from "@festival-de-verao/shared-types";

export interface UsuarioBarra {
  nome: string;
  iniciais: string;
  papel: string;
  email: string;
  /** Só gestor troca a senha pelo painel; a do admin geral é a do .env do servidor. */
  podeTrocarSenha: boolean;
}

const papeis: Record<AdminLogado["role"], string> = {
  ADMIN: "Coordenação geral",
  GESTOR_MODALIDADE: "Gestão de modalidade",
};

/** Dados da pessoa da organização para a barra lateral do painel. */
export function usuarioDaBarra(admin: AdminLogado): UsuarioBarra {
  const partes = admin.nome.trim().split(/\s+/).filter(Boolean);
  const iniciais = (partes.length > 1 ? [partes[0], partes[partes.length - 1]] : partes).map((p) => p.charAt(0).toUpperCase()).join("");
  return { nome: admin.nome, iniciais, papel: papeis[admin.role], email: admin.email, podeTrocarSenha: admin.role !== "ADMIN" };
}

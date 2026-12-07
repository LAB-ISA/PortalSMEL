import "server-only";
import { cookies } from "next/headers";

export type TipoSessao = "usuario" | "admin";

/** Nome e validade de cada cookie. A validade acompanha a do JWT (USER_JWT_EXPIRES_IN 7d, ADMIN_JWT_EXPIRES_IN 8h). */
const COOKIES: Record<TipoSessao, { nome: string; maxAge: number }> = {
  usuario: { nome: "sessao", maxAge: 7 * 24 * 60 * 60 },
  admin: { nome: "sessao_admin", maxAge: 8 * 60 * 60 },
};

export const NOME_COOKIE = { usuario: COOKIES.usuario.nome, admin: COOKIES.admin.nome } as const;

export async function gravarSessao(tipo: TipoSessao, token: string): Promise<void> {
  const { nome, maxAge } = COOKIES[tipo];
  (await cookies()).set(nome, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function lerToken(tipo: TipoSessao): Promise<string | undefined> {
  return (await cookies()).get(COOKIES[tipo].nome)?.value || undefined;
}

export async function limparSessao(tipo: TipoSessao): Promise<void> {
  (await cookies()).delete(COOKIES[tipo].nome);
}

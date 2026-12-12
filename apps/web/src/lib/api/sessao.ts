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

// ---------- login do painel com código por e-mail ----------

const COOKIE_DESAFIO = "desafio_painel";
const COOKIE_APARELHO = "aparelho_painel";

function opcoesCookie(maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge };
}

/** Desafio da segunda etapa (10 min, como o código). O e-mail mascarado vai junto para a tela do código. */
export async function gravarDesafio(desafio: string, emailMascarado: string): Promise<void> {
  (await cookies()).set(COOKIE_DESAFIO, JSON.stringify({ desafio, emailMascarado }), opcoesCookie(10 * 60));
}

export async function lerDesafio(): Promise<{ desafio: string; emailMascarado: string } | undefined> {
  const bruto = (await cookies()).get(COOKIE_DESAFIO)?.value;
  if (!bruto) return undefined;
  try {
    const dados = JSON.parse(bruto) as { desafio?: unknown; emailMascarado?: unknown };
    if (typeof dados.desafio !== "string" || typeof dados.emailMascarado !== "string") return undefined;
    return { desafio: dados.desafio, emailMascarado: dados.emailMascarado };
  } catch {
    return undefined;
  }
}

export async function limparDesafio(): Promise<void> {
  (await cookies()).delete(COOKIE_DESAFIO);
}

/** Navegador lembrado do painel: depois do código, 30 dias sem pedir código de novo (a API decide se ainda vale). */
export async function gravarAparelho(token: string): Promise<void> {
  (await cookies()).set(COOKIE_APARELHO, token, opcoesCookie(30 * 24 * 60 * 60));
}

export async function lerAparelho(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_APARELHO)?.value || undefined;
}

export async function limparAparelho(): Promise<void> {
  (await cookies()).delete(COOKIE_APARELHO);
}

/**
 * Regra do proxy: para onde mandar quem chega a uma área logada sem o cookie da sessão (null = segue).
 * É só uma checagem otimista; quem valida o token de verdade é a API.
 */
export function destinoSemSessao(
  pathname: string,
  search: string,
  sessoes: { usuario: boolean; admin: boolean },
): string | null {
  const ehConta = pathname === "/minha-conta" || pathname.startsWith("/minha-conta/");
  if (ehConta && !sessoes.usuario) {
    return `/entrar?volta=${encodeURIComponent(pathname + search)}`;
  }

  const ehPainel = pathname === "/admin" || pathname.startsWith("/admin/");
  if (ehPainel && pathname !== "/admin/login" && !sessoes.admin) {
    return "/admin/login";
  }

  return null;
}

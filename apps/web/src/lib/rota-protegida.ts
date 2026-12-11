import { destinoSeguro } from "./destino";

/**
 * Regra do proxy: para onde mandar quem chega a uma área logada sem o cookie da sessão (null = segue).
 * É só uma checagem otimista; quem valida o token de verdade é a API.
 */
export function destinoSemSessao(
  pathname: string,
  search: string,
  sessoes: { usuario: boolean; admin: boolean },
): string | null {
  const ehConta = pathname === "/minha-conta" || pathname.startsWith("/minha-conta/") || pathname.startsWith("/inscricao/") || pathname.startsWith("/matricula/");
  if (ehConta && !sessoes.usuario) {
    return `/entrar?volta=${encodeURIComponent(pathname + search)}`;
  }

  const ehPainel = pathname === "/admin" || pathname.startsWith("/admin/");
  if (ehPainel && pathname !== "/admin/login" && !sessoes.admin) {
    return `/entrar?volta=${encodeURIComponent(pathname + search)}`;
  }

  return null;
}

export type AreaSessao = "usuario" | "admin";

/** Cabeçalho interno em que o proxy passa a página pedida para as páginas logadas (Server Components não a conhecem). */
/** Tela onde a pessoa do painel troca a senha (obrigatória com senha provisória). */
export const CAMINHO_TROCAR_SENHA = "/admin/trocar-senha";

export const CABECALHO_CAMINHO = "x-caminho-atual";

/** Rota que apaga o cookie vencido (Server Component não pode apagar cookie) e manda para o login único. */
export function urlSessaoExpirada(area: AreaSessao, volta: string | null | undefined): string {
  const params = new URLSearchParams({ area });
  if (volta) params.set("volta", volta);
  return `/sessao-expirada?${params}`;
}

/** Para onde a rota /sessao-expirada manda, depois de apagar o cookie. */
export function destinoSessaoExpirada(_area: AreaSessao, volta: string | null | undefined): string {
  const seguro = destinoSeguro(volta, "");
  return seguro ? `/entrar?volta=${encodeURIComponent(seguro)}` : "/entrar";
}

/** Destino após login único conforme o tipo de conta autenticado e o parâmetro `volta`. */
export function destinoAposLogin(tipo: AreaSessao, volta: string | null | undefined): string {
  const seguro = destinoSeguro(volta, "");
  const ehRotaAdmin = seguro === "/admin" || seguro.startsWith("/admin/") || seguro.startsWith("/admin?");
  const ehLoginAntigo = seguro === "/admin/login" || seguro.startsWith("/admin/login?") || seguro.startsWith("/admin/login/");

  if (tipo === "admin") {
    return ehRotaAdmin && !ehLoginAntigo ? seguro : "/admin";
  }

  return seguro && !ehRotaAdmin ? seguro : "/minha-conta";
}

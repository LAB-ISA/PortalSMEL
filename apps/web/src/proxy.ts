import { NextResponse, type NextRequest } from "next/server";
import { CABECALHO_CAMINHO, destinoSemSessao } from "@/lib/rota-protegida";

// Mesmos nomes de src/lib/api/sessao.ts (aquele arquivo é server-only e não roda aqui).
const COOKIE_USUARIO = "sessao";
const COOKIE_ADMIN = "sessao_admin";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const destino = destinoSemSessao(pathname, search, {
    usuario: request.cookies.has(COOKIE_USUARIO),
    admin: request.cookies.has(COOKIE_ADMIN),
  });
  if (!destino) {
    // Passa a página pedida adiante: se a API disser que a sessão venceu, a pessoa volta para ela depois do login.
    const headers = new Headers(request.headers);
    headers.set(CABECALHO_CAMINHO, pathname + search);
    return NextResponse.next({ request: { headers } });
  }
  return NextResponse.redirect(new URL(destino, request.url));
}

export const config = {
  matcher: ["/minha-conta/:path*", "/inscricao/:path*", "/matricula/:path*", "/admin/:path*"],
};

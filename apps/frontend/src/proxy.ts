import { NextResponse, type NextRequest } from "next/server";
import { destinoSemSessao } from "@/lib/rota-protegida";

// Mesmos nomes de src/lib/api/sessao.ts (aquele arquivo é server-only e não roda aqui).
const COOKIE_USUARIO = "sessao";
const COOKIE_ADMIN = "sessao_admin";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const destino = destinoSemSessao(pathname, search, {
    usuario: request.cookies.has(COOKIE_USUARIO),
    admin: request.cookies.has(COOKIE_ADMIN),
  });
  if (!destino) return NextResponse.next();
  return NextResponse.redirect(new URL(destino, request.url));
}

export const config = {
  matcher: ["/minha-conta/:path*", "/admin/:path*"],
};

import { type NextRequest, NextResponse } from "next/server";
import { limparSessao } from "@/lib/api/sessao";
import { destinoSessaoExpirada, type AreaSessao } from "@/lib/rota-protegida";

/**
 * A API respondeu 401 (token vencido ou conta desativada) com o cookie ainda no navegador. Server Components não podem
 * apagar cookie, então as páginas mandam para cá: apaga o cookie da área e volta ao login, guardando a página pedida.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const area: AreaSessao = searchParams.get("area") === "admin" ? "admin" : "usuario";
  await limparSessao(area);
  return NextResponse.redirect(new URL(destinoSessaoExpirada(area, searchParams.get("volta")), request.url));
}

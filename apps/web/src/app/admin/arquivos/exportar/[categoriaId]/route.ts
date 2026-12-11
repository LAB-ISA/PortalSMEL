import { repassarArquivoAdmin } from "@/lib/api/arquivo-admin";

/** CSV dos inscritos de uma categoria. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/arquivos/exportar/[categoriaId]">) {
  const { categoriaId } = await ctx.params;
  return repassarArquivoAdmin(`/admin/categorias/${encodeURIComponent(categoriaId)}/exportar`, "Categoria não encontrada.");
}

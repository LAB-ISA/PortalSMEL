import { repassarArquivoAdmin } from "@/lib/api/arquivo-admin";

/** Planilha (CSV) do evento inteiro: todas as categorias que quem está logado pode ver. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/arquivos/exportar-evento/[evento]">) {
  const { evento } = await ctx.params;
  return repassarArquivoAdmin(`/admin/eventos/${encodeURIComponent(evento)}/exportar`, "Evento não encontrado.");
}

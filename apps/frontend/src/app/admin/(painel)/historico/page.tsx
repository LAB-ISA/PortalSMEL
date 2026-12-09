import { ROTULO_ACAO_ADMIN, TIPOS_ACAO_ADMIN, type TipoAcaoAdmin } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarHistorico } from "@/lib/api/historico";
import { botao, cx } from "@/lib/estilos";
import { formatarQuando, lerFiltrosHistorico, paramsHistorico } from "@/lib/historico";

export const metadata: Metadata = { title: "Histórico" };

const TOM: Partial<Record<TipoAcaoAdmin, string>> = {
  documento_aprovado: "bg-verde-claro text-verde-escuro",
  documento_recusado: "bg-pink-claro text-pink-profundo",
  inscricao_cancelada: "bg-pink-claro text-pink-profundo",
  matricula_cancelada: "bg-pink-claro text-pink-profundo",
  fila_chamada: "bg-azul-claro text-azul-escuro",
};

/** Quem aprovou, recusou, cancelou ou mudou vagas e documentos, e quando. Só a administração geral vê. */
export default async function PaginaHistorico({ searchParams }: PageProps<"/admin/historico">) {
  const { admin, token } = await exigirAdmin();
  if (admin.role !== "ADMIN") redirect("/admin");
  const filtros = lerFiltrosHistorico(await searchParams);
  const r = await listarHistorico(token, filtros);
  const paginas = Math.max(1, Math.ceil(r.total / r.porPagina));
  const filtrando = Boolean(filtros.tipo || filtros.adminId || filtros.busca);
  const link = (pagina: number) => `/admin/historico${paramsHistorico({ ...filtros, pagina }, "tela")}`;

  return (
    <>
      <CabecalhoAdmin
        titulo="Histórico de ações"
        descricao="Cada aprovação, recusa, cancelamento, chamada da fila e mudança de vagas ou de documentos pedidos fica registrada aqui, com quem fez e quando. Ninguém edita nem apaga."
      />

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="h-tipo" className="text-xs font-semibold text-tinta-3">
            Ação
          </label>
          <select id="h-tipo" name="tipo" defaultValue={filtros.tipo ?? ""} className="campo min-h-11 py-2 text-sm">
            <option value="">Todas</option>
            {TIPOS_ACAO_ADMIN.map((t) => (
              <option key={t} value={t}>
                {ROTULO_ACAO_ADMIN[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="h-pessoa" className="text-xs font-semibold text-tinta-3">
            Quem fez
          </label>
          <select id="h-pessoa" name="pessoa" defaultValue={filtros.adminId ?? ""} className="campo min-h-11 py-2 text-sm">
            <option value="">Todos</option>
            {r.pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="h-busca" className="text-xs font-semibold text-tinta-3">
            Procurar
          </label>
          <input
            id="h-busca"
            name="busca"
            type="search"
            maxLength={100}
            defaultValue={filtros.busca}
            placeholder="Protocolo, nome, motivo…"
            className="campo min-h-11 py-2 text-sm"
          />
        </div>
        <button type="submit" className={botao("secundario", "sm")}>
          Filtrar
        </button>
        {filtrando && (
          <Link href="/admin/historico" className="inline-flex min-h-11 items-center text-sm font-semibold text-azul hover:underline">
            Limpar filtros
          </Link>
        )}
      </form>

      {r.itens.length === 0 ? (
        <SemDados
          titulo={filtrando ? "Nada com esses filtros" : "Ainda não há ações registradas"}
          texto={filtrando ? "Troque a ação, a pessoa ou o texto procurado." : "As próximas aprovações, recusas e cancelamentos vão aparecer aqui."}
        />
      ) : (
        <section className="cartao flex flex-col gap-4 p-5">
          <p className="text-sm text-tinta-2" aria-live="polite">
            {r.total} {r.total === 1 ? "ação" : "ações"}
            {paginas > 1 ? ` · página ${r.pagina} de ${paginas}` : ""}
          </p>
          <div tabIndex={0} role="region" aria-label="Histórico (role para o lado)" className="relative -mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-tinta-3">
                  <th scope="col" className="py-2 font-semibold">Quando</th>
                  <th scope="col" className="py-2 font-semibold">Quem</th>
                  <th scope="col" className="py-2 font-semibold">Ação</th>
                  <th scope="col" className="py-2 font-semibold">O que aconteceu</th>
                </tr>
              </thead>
              <tbody>
                {r.itens.map((a) => (
                  <tr key={a.id} className="border-b border-linha align-top last:border-0">
                    <td className="whitespace-nowrap py-3 pr-3 tabular-nums text-tinta-2">{formatarQuando(a.quando)}</td>
                    <td className="py-3 pr-3 font-semibold">{a.admin}</td>
                    <td className="py-3 pr-3">
                      <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", TOM[a.tipo] ?? "bg-nevoa text-tinta-2")}>
                        {ROTULO_ACAO_ADMIN[a.tipo] ?? a.tipo}
                      </span>
                    </td>
                    <td className="py-3 text-tinta-2">{a.descricao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {paginas > 1 && (
            <nav aria-label="Páginas do histórico" className="flex items-center justify-between gap-3">
              {r.pagina > 1 ? (
                <Link href={link(r.pagina - 1)} className={botao("secundario", "sm")}>
                  Mais recentes
                </Link>
              ) : (
                <span />
              )}
              {r.pagina < paginas && (
                <Link href={link(r.pagina + 1)} className={botao("secundario", "sm")}>
                  Mais antigas
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </>
  );
}

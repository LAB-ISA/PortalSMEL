import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { listarNoticiasAdmin } from "@/lib/api/painel";
import { botao, cx } from "@/lib/estilos";
import { formatarData } from "@/lib/portal";

export const metadata: Metadata = { title: "Notícias" };

/** Todas as notícias, publicadas e rascunhos, da mais nova para a mais antiga. */
export default async function PaginaNoticiasAdmin() {
  const { token } = await exigirAdmin();
  const noticias = [...(await listarNoticiasAdmin(token))].sort((a, b) => b.dataISO.localeCompare(a.dataISO));

  return (
    <>
      <CabecalhoAdmin
        titulo="Notícias"
        descricao="As publicadas aparecem na página de notícias e na home. Os rascunhos ficam só aqui."
        acoes={
          <Link href="/admin/noticias/nova" className={botao("principal", "sm")}>
            <Icone nome="mais" tamanho={16} /> Nova notícia
          </Link>
        }
      />
      {noticias.length === 0 ? (
        <SemDados titulo="Nenhuma notícia ainda" texto="Crie a primeira notícia pelo botão Nova notícia." />
      ) : (
        <ul className="flex flex-col gap-3">
          {noticias.map((n) => (
            <li key={n.id}>
              <Link href={`/admin/noticias/${n.slug}`} className="cartao flex flex-wrap items-center gap-3 p-4 hover:bg-nevoa">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold text-marinho">{n.titulo}</span>
                  <span className="text-sm text-tinta-3">{formatarData(n.dataISO)}</span>
                </span>
                <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", n.publicada ? "bg-verde-claro text-verde-escuro" : "bg-nevoa text-tinta-2")}>
                  {n.publicada ? "Publicada" : "Rascunho"}
                </span>
                <Icone nome="seta" tamanho={18} className="shrink-0 text-marinho" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

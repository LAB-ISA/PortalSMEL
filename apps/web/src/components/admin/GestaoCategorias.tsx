import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import Link from "next/link";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { EditorCategorias } from "@/components/admin/EditorCategorias";
import { corOnda, cx } from "@/lib/estilos";
import type { Evento, Modalidade } from "@/lib/tipos";

/** Página de categorias de um evento: abas por modalidade + editor de vagas. `base` é o endereço da área do evento. */
export function GestaoCategorias({ evento, modalidade, base }: { evento: Evento; modalidade: Modalidade; base: string }) {
  return (
    <>
      <CabecalhoAdmin
        titulo="Categorias e vagas"
        descricao="Defina o limite de vagas de cada categoria. Quando lota, a inscrição vira lista de espera automaticamente."
      />
      <nav aria-label="Modalidades" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {evento.modalidades.map((m) => {
            const sel = m.slug === modalidade.slug;
            return (
              <li key={m.slug}>
                <Link
                  href={`${base}/categorias/${m.slug}`}
                  aria-current={sel ? "page" : undefined}
                  className={cx(
                    "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border-2 py-1 pl-1 pr-4 text-sm font-bold",
                    sel ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta-2 hover:border-borda",
                  )}
                >
                  <span className={cx("flex h-8 w-8 items-center justify-center rounded-full", corOnda[m.cor].faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}>
                    <PictogramaModalidade modalidade={m} tamanho={16} />
                  </span>
                  {m.nome}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <EditorCategorias key={modalidade.slug} modalidade={modalidade} />
    </>
  );
}

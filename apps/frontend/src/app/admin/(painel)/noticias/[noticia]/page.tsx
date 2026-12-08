import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioNoticia } from "@/components/admin/FormularioNoticia";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarNoticiaAdmin, listarEventosAdmin } from "@/lib/api/painel";
import { botao } from "@/lib/estilos";

/** Uma busca por pedido (metadata e página pedem a mesma notícia). */
const noticiaDoPainel = cache(async (slug: string) => {
  const { token } = await exigirAdmin();
  return { noticia: await buscarNoticiaAdmin(token, slug), token };
});

export async function generateMetadata({ params }: PageProps<"/admin/noticias/[noticia]">): Promise<Metadata> {
  const { noticia } = await noticiaDoPainel((await params).noticia);
  return { title: noticia?.titulo ?? "Notícia" };
}

export default async function PaginaEditarNoticia({ params, searchParams }: PageProps<"/admin/noticias/[noticia]">) {
  const { noticia, token } = await noticiaDoPainel((await params).noticia);
  if (!noticia) notFound();
  const eventos = await listarEventosAdmin(token);
  const { foto } = await searchParams;

  return (
    <>
      <Link href="/admin/noticias" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Notícias
      </Link>
      <CabecalhoAdmin
        titulo="Editar notícia"
        descricao={noticia.publicada ? "Publicada: as mudanças aparecem no site ao salvar." : "Rascunho: não aparece no site."}
        acoes={
          noticia.publicada ? (
            <Link href={`/noticias/${noticia.slug}`} className={botao("secundario", "sm")}>
              <Icone nome="olho" tamanho={16} /> Ver no site
            </Link>
          ) : undefined
        }
      />
      <FormularioNoticia
        inicial={noticia}
        avisoFoto={foto === "falhou"}
        eventos={eventos.map((e) => ({ id: e.id, slug: e.slug, nome: `${e.nome} ${e.edicao}` }))}
      />
    </>
  );
}

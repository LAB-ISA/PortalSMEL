import type { Metadata } from "next";
import { origemDoSite } from "@/lib/api/origem";
import { metadadosCompartilhar } from "@/lib/compartilhar";
import { FOTO_PADRAO } from "@/lib/fotos";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarNoticiaPorSlug } from "@/lib/api/conteudo";
import { formatarData } from "@/lib/portal";

export async function generateMetadata({ params }: PageProps<"/noticias/[noticia]">): Promise<Metadata> {
  await connection();
  const { noticia } = await params;
  const n = await buscarNoticiaPorSlug(noticia);
  if (!n) return { title: "Notícia" };
  return metadadosCompartilhar(
    { titulo: n.titulo, descricao: n.resumo, imagem: n.imagem ?? FOTO_PADRAO.noticias, caminho: `/noticias/${n.slug}`, tipo: "article" },
    await origemDoSite(),
  );
}

export default async function PaginaNoticia({ params }: PageProps<"/noticias/[noticia]">) {
  await connection();
  const { noticia: slug } = await params;
  const n = await buscarNoticiaPorSlug(slug);
  if (!n) notFound();

  return (
    <>
      <TopoPagina
        titulo={n.titulo}
        subtitulo={formatarData(n.dataISO)}
        imagem={n.imagem ?? undefined}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/noticias", rotulo: "Notícias" },
        ]}
      />
      <article className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10 text-base leading-relaxed text-tinta-2 sm:px-6">
        {n.paragrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {n.eventoSlug && (
          <Link href={`/eventos/${n.eventoSlug}`} className="mt-2 inline-flex min-h-11 items-center gap-1 self-start font-bold text-azul hover:underline">
            Ver o evento <Icone nome="seta" tamanho={18} />
          </Link>
        )}
      </article>
    </>
  );
}

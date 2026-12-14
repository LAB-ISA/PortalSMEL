import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { GradeFotos } from "@/components/site/galeria/GradeFotos";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarEventoPorSlug, buscarGaleria } from "@/lib/api/conteudo";
import { cx } from "@/lib/estilos";
import { fotosDaModalidade, modalidadesDaGaleria } from "@/lib/galeria";

export async function generateMetadata({ params }: PageProps<"/eventos/[evento]/fotos">): Promise<Metadata> {
  await connection();
  const { evento } = await params;
  const e = await buscarEventoPorSlug(evento);
  return { title: e ? `Fotos · ${e.nome} ${e.edicao}` : "Fotos" };
}

export default async function PaginaFotosEvento({ params, searchParams }: PageProps<"/eventos/[evento]/fotos">) {
  await connection();
  const { evento: slug } = await params;
  const { modalidade } = await searchParams;
  const filtro = typeof modalidade === "string" && modalidade ? modalidade : null;
  const [evento, galeria] = await Promise.all([buscarEventoPorSlug(slug), buscarGaleria(slug)]);
  if (!evento || !galeria) notFound();

  const modalidades = modalidadesDaGaleria(galeria.fotos);
  const fotos = fotosDaModalidade(galeria.fotos, filtro);
  const filtros = [{ slug: null, nome: "Todas", total: galeria.fotos.length }, ...modalidades];

  return (
    <>
      <TopoPagina
        titulo={`Fotos · ${evento.nome} ${evento.edicao}`}
        subtitulo={`${evento.periodo} · ${evento.local}`}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/eventos", rotulo: "Eventos" },
          { href: `/eventos/${evento.slug}`, rotulo: evento.nome },
        ]}
        imagem={evento.imagem ?? undefined}
        onda
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-16 pt-4 sm:px-6">
        {modalidades.length > 0 && (
          <nav aria-label="Filtrar por modalidade">
            <ul className="flex flex-wrap gap-2">
              {filtros.map((m) => {
                const ativo = m.slug === filtro;
                return (
                  <li key={m.slug ?? "todas"}>
                    <Link
                      href={m.slug ? `?modalidade=${encodeURIComponent(m.slug)}` : `/eventos/${evento.slug}/fotos`}
                      aria-current={ativo ? "page" : undefined}
                      className={cx(
                        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold",
                        ativo ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta-2 hover:border-marinho",
                      )}
                    >
                      {m.nome} <span className={ativo ? "text-white/80" : "text-tinta-3"}>{m.total}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        {fotos.length > 0 ? (
          <GradeFotos fotos={fotos} />
        ) : (
          <p className="rounded-xl bg-nevoa p-6 text-tinta-2">Ainda não há fotos {filtro ? "desta modalidade" : "deste evento"}.</p>
        )}

        <div className="flex flex-wrap gap-4">
          {galeria.albumUrl && (
            <a
              href={galeria.albumUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-azul hover:underline"
            >
              <Icone nome="camera" tamanho={18} /> Álbum completo <span className="sr-only">(abre em outra aba)</span>
            </a>
          )}
          <Link href={`/eventos/${evento.slug}`} className="inline-flex min-h-11 items-center font-semibold text-azul hover:underline">
            Voltar para {evento.nome}
          </Link>
        </div>
      </div>
    </>
  );
}

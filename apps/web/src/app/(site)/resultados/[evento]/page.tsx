import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FaixaFotos } from "@/components/site/galeria/FaixaFotos";
import { AcompanheEvento } from "@/components/site/resultados/AcompanheEvento";
import { ChaveMataMata } from "@/components/site/resultados/ChaveMataMata";
import { JogosPorRodada } from "@/components/site/resultados/JogosPorRodada";
import { ClassificacaoFinal } from "@/components/site/resultados/ClassificacaoFinal";
import { LegendaTabela, TabelaClassificacao } from "@/components/site/resultados/TabelaClassificacao";
import { TopoPagina } from "@/components/ui/Topo";
import { corOnda, cx } from "@/lib/estilos";
import { buscarEventoPorSlug, buscarGaleria, buscarNoticias, buscarRedes, buscarResultados } from "@/lib/api/conteudo";
import { fotosDaModalidade, semFalha } from "@/lib/galeria";
import { buscarModalidadeDoEvento, noticiasDoEvento, textoCompartilharResultado } from "@/lib/portal";

export async function generateMetadata({ params }: PageProps<"/resultados/[evento]">): Promise<Metadata> {
  await connection();
  const { evento } = await params;
  const e = await buscarEventoPorSlug(evento);
  return { title: e ? `Resultados · ${e.nome} ${e.edicao}` : "Resultados" };
}

export default async function PaginaResultadosEvento({ params }: PageProps<"/resultados/[evento]">) {
  await connection();
  const { evento: slug } = await params;
  const [evento, resultados, noticias, redes, galeria] = await Promise.all([
    buscarEventoPorSlug(slug),
    buscarResultados(slug),
    buscarNoticias(),
    buscarRedes(),
    semFalha(buscarGaleria(slug)),
  ]);
  if (!evento || resultados.length === 0) notFound();

  return (
    <>
      <TopoPagina
        titulo={`${evento.nome} ${evento.edicao}`}
        subtitulo={`Resultados · ${evento.periodo} · ${evento.local}`}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/resultados", rotulo: "Resultados" },
        ]}
        imagem={evento.imagem ?? undefined}
        onda
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 pb-16 pt-4 sm:px-6">
        {resultados.map((r, i) => {
          // A faixa de fotos fecha a última categoria de cada modalidade (os resultados vêm agrupados por modalidade).
          const ultimaDaModalidade = resultados[i + 1]?.modalidadeSlug !== r.modalidadeSlug;
          const modalidade = buscarModalidadeDoEvento(evento, r.modalidadeSlug);
          const cores = modalidade ? corOnda[modalidade.cor] : undefined;
          const id = `categoria-${r.modalidadeSlug}-${r.categoria}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          return (
            <section key={id} aria-labelledby={id}>
              <div className="mb-6 flex items-center gap-3 border-b-2 border-marinho pb-2">
                {modalidade && (
                  <span aria-hidden className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", cores?.claro, cores?.texto)}>
                    <PictogramaModalidade modalidade={modalidade} tamanho={22} />
                  </span>
                )}
                <h2 id={id} className="flex flex-col text-4xl font-bold leading-none text-marinho">
                  <span className="text-base font-semibold text-tinta-3">{modalidade?.nome}</span>
                  {r.categoria}
                </h2>
              </div>

              {r.grupos && r.grupos.length > 0 ? (
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="flex min-w-0 flex-col gap-4">
                    <h3 className="font-placar text-3xl font-bold text-marinho">Classificação</h3>
                    {r.grupos.map((g) => (
                      <TabelaClassificacao key={g.nome} grupo={g} mostrarNome={r.grupos!.length > 1} />
                    ))}
                    <LegendaTabela />
                  </div>
                  <div className="flex min-w-0 flex-col gap-4">
                    <h3 className="font-placar text-3xl font-bold text-marinho">Jogos</h3>
                    <JogosPorRodada grupos={r.grupos} />
                  </div>
                </div>
              ) : (
                <ClassificacaoFinal classificacao={r.classificacao} />
              )}

              {r.mataMata && r.mataMata.length > 0 && (
                <div className="mt-10 flex flex-col gap-4">
                  <h3 className="font-placar text-3xl font-bold text-marinho">Mata-mata</h3>
                  <ChaveMataMata fases={r.mataMata} />
                </div>
              )}

              {ultimaDaModalidade && galeria && (
                <div className="mt-10">
                  <FaixaFotos
                    eventoSlug={evento.slug}
                    modalidadeSlug={r.modalidadeSlug}
                    modalidadeNome={modalidade?.nome ?? r.modalidadeSlug}
                    fotos={fotosDaModalidade(galeria.fotos, r.modalidadeSlug)}
                  />
                </div>
              )}
            </section>
          );
        })}

        <AcompanheEvento
          evento={evento}
          noticias={noticiasDoEvento(noticias, evento.slug)}
          textoCompartilhar={textoCompartilharResultado(evento, resultados)}
          instagram={redes.instagram}
        />

        <Link
          href="/resultados"
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-azul underline-offset-4 hover:underline"
        >
          Ver resultados de outros eventos
        </Link>
      </div>
    </>
  );
}

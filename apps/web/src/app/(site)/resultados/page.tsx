import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { connection } from "next/server";
import { fotoDaPagina } from "@/lib/api/capa";
import { buscarEventos, buscarResultados } from "@/lib/api/conteudo";
import { buscarModalidadeDoEvento, separarPodio } from "@/lib/portal";

export const metadata: Metadata = { title: "Resultados" };

export default async function PaginaResultados() {
  await connection();
  const [eventos, foto] = await Promise.all([buscarEventos(), fotoDaPagina("resultados")]);
  const encerrados = eventos.filter((e) => e.situacao === "encerrado");
  const porEvento = new Map(
    await Promise.all(encerrados.map(async (e) => [e.slug, await buscarResultados(e.slug)] as const)),
  );
  const resultadosDoEvento = (slug: string) => porEvento.get(slug) ?? [];
  const comResultados = encerrados
    .filter((e) => resultadosDoEvento(e.slug).length > 0)
    .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));

  return (
    <>
      <TopoPagina
        titulo="Resultados"
        subtitulo="Classificação e campeões dos eventos já realizados."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem={foto}
        onda
      />
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
          <h2 className="text-4xl font-bold text-marinho">Eventos encerrados</h2>
          <span className="text-sm text-tinta-3">
            {comResultados.length} {comResultados.length === 1 ? "evento" : "eventos"} com resultado
          </span>
        </div>

        {comResultados.length === 0 ? (
          <p className="rounded-md bg-nevoa p-5 text-sm text-tinta-2">
            Ainda não há resultados publicados. Assim que um evento terminar, a classificação aparece aqui.
          </p>
        ) : (
          <ul className="flex flex-col gap-8">
            {comResultados.map((e) => {
              const resultados = resultadosDoEvento(e.slug);
              return (
                <li key={e.slug}>
                  <article className="grid overflow-hidden rounded-2xl border border-marinho/5 bg-white shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <Foto src={e.imagem ?? undefined} icone="trofeu" sizes="(min-width: 768px) 40vw, 100vw" className="aspect-[16/9] md:aspect-auto md:min-h-full" />
                    <div className="flex flex-col gap-5 p-5 sm:p-7">
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-semibold text-azul">{e.periodo}</p>
                        <h3 className="font-placar text-3xl font-bold leading-tight text-marinho sm:text-4xl">
                          {e.nome} {e.edicao}
                        </h3>
                        <p className="text-sm text-tinta-3">{e.local}</p>
                      </div>

                      <div>
                        <h4 className="mb-2 text-sm font-semibold text-tinta-2">Campeões</h4>
                        <ul className="divide-y divide-linha border-y border-linha">
                          {resultados.map((r) => {
                            const campeao = separarPodio(r.classificacao).podio[0];
                            const modalidade = buscarModalidadeDoEvento(e, r.modalidadeSlug);
                            return (
                              <li key={`${r.modalidadeSlug}-${r.categoria}`} className="flex items-center gap-3 py-3">
                                <span
                                  aria-hidden
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amarelo font-placar text-lg font-bold text-marinho"
                                >
                                  1º
                                </span>
                                <span className="flex min-w-0 flex-col">
                                  <span className="font-placar text-xl font-semibold leading-tight text-tinta">{campeao?.nome}</span>
                                  <span className="text-sm text-tinta-3">
                                    {modalidade?.nome}, {r.categoria}
                                  </span>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <Link
                        href={`/resultados/${e.slug}`}
                        className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-marinho px-6 font-semibold text-white transition-colors duration-200 hover:bg-azul-escuro"
                      >
                        Ver classificação completa
                        <span className="sr-only"> de {e.nome} {e.edicao}</span>
                        <Icone nome="seta" tamanho={18} traco={2.2} />
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

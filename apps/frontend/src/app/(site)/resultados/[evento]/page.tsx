import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AcompanheEvento } from "@/components/site/resultados/AcompanheEvento";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { corOnda, cx } from "@/lib/estilos";
import { eventos, noticias, resultadosDoEvento } from "@/lib/dados";
import { buscarEvento, buscarModalidadeDoEvento, noticiasDoEvento, separarPodio, textoCompartilharResultado } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.filter((e) => resultadosDoEvento(e.slug).length > 0).map((e) => ({ evento: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/resultados/[evento]">): Promise<Metadata> {
  const { evento } = await params;
  const e = buscarEvento(eventos, evento);
  return { title: e ? `Resultados · ${e.nome} ${e.edicao}` : "Resultados" };
}

/**
 * Degraus do pódio (no celular, vira lista com medalhas; no computador, o número fica no degrau e a medalha no fio de cima), na ordem 1º, 2º e 3º (a ordem da leitura). No computador o pódio aparece como na premiação:
 * 2º à esquerda, 1º no meio e mais alto, 3º à direita (só a ordem visual muda, com `order`).
 */
const degraus = [
  { medalha: "bg-amarelo text-marinho", degrau: "border-amarelo bg-marinho text-white sm:h-40", ordem: "sm:order-2" },
  { medalha: "bg-[#d9dee5] text-marinho", degrau: "border-[#d9dee5] bg-azul text-white sm:h-28", ordem: "sm:order-1" },
  { medalha: "bg-[#e7b98a] text-marinho", degrau: "border-[#e7b98a] bg-azul-claro text-azul-escuro sm:h-20", ordem: "sm:order-3" },
];

export default async function PaginaResultadosEvento({ params }: PageProps<"/resultados/[evento]">) {
  const { evento: slug } = await params;
  const evento = buscarEvento(eventos, slug);
  const resultados = evento ? resultadosDoEvento(evento.slug) : [];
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
        imagem={evento.imagem}
        onda
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 pb-16 pt-4 sm:px-6">
        {resultados.map((r) => {
          const modalidade = buscarModalidadeDoEvento(evento, r.modalidadeSlug);
          const cores = modalidade ? corOnda[modalidade.cor] : undefined;
          const { podio, demais } = separarPodio(r.classificacao);
          const id = `categoria-${r.modalidadeSlug}-${r.categoria}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          return (
            <section key={id} aria-labelledby={id}>
              <div className="mb-6 flex items-center gap-3 border-b-2 border-marinho pb-2">
                {modalidade && (
                  <span aria-hidden className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", cores?.claro, cores?.texto)}>
                    <Icone nome={modalidade.icone} tamanho={22} />
                  </span>
                )}
                <h2 id={id} className="flex flex-col text-4xl font-bold leading-none text-marinho">
                  <span className="text-base font-semibold text-tinta-3">{modalidade?.nome}</span>
                  {r.categoria}
                </h2>
              </div>

              <ol className="grid gap-3 sm:mx-auto sm:max-w-4xl sm:grid-cols-3 sm:items-end sm:gap-4">
                {podio.map((c, i) => (
                  <li key={c.posicao} className={cx("flex flex-col", degraus[i].ordem)}>
                    <div className="flex items-center gap-3 px-1 pb-3 sm:justify-center sm:text-center">
                      <span
                        aria-hidden
                        className={cx(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-placar text-xl font-bold sm:hidden",
                          degraus[i].medalha,
                        )}
                      >
                        {c.posicao}º
                      </span>
                      <span className="sr-only">{c.posicao}º lugar:</span>
                      <span className={cx("font-placar font-bold leading-tight text-tinta", i === 0 ? "text-3xl" : "text-2xl")}>{c.nome}</span>
                    </div>
                    <span
                      aria-hidden
                      className={cx(
                        "hidden items-start justify-center rounded-t-md border-t-8 pt-3 font-placar text-5xl font-bold tabular-nums sm:flex",
                        degraus[i].degrau,
                      )}
                    >
                      {c.posicao}º
                    </span>
                  </li>
                ))}
              </ol>

              {demais.length > 0 && (
                <ol className="mt-6 divide-y divide-linha border-y border-linha sm:mx-auto sm:max-w-4xl" start={4}>
                  {demais.map((c) => (
                    <li key={c.posicao} className="flex items-center gap-4 px-1 py-3">
                      <span className="w-10 shrink-0 font-placar text-xl font-bold tabular-nums text-tinta-3">{c.posicao}º</span>
                      <span className="font-semibold text-tinta">{c.nome}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          );
        })}

        <AcompanheEvento
          evento={evento}
          noticias={noticiasDoEvento(noticias, evento.slug)}
          textoCompartilhar={textoCompartilharResultado(evento, resultados)}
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

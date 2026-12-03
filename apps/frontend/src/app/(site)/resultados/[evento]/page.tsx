import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopoPagina } from "@/components/ui/Topo";
import { cx } from "@/lib/estilos";
import { eventos, resultadosDoEvento } from "@/lib/dados";
import { buscarEvento, buscarModalidadeDoEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.filter((e) => resultadosDoEvento(e.slug).length > 0).map((e) => ({ evento: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/resultados/[evento]">): Promise<Metadata> {
  const { evento } = await params;
  const e = buscarEvento(eventos, evento);
  return { title: e ? `Resultados · ${e.nome} ${e.edicao}` : "Resultados" };
}

const podio = ["bg-amarelo-claro text-amarelo-profundo", "bg-areia text-tinta", "bg-laranja-claro text-laranja-profundo"];

export default async function PaginaResultadosEvento({ params }: PageProps<"/resultados/[evento]">) {
  const { evento: slug } = await params;
  const evento = buscarEvento(eventos, slug);
  const resultados = evento ? resultadosDoEvento(evento.slug) : [];
  if (!evento || resultados.length === 0) notFound();

  return (
    <>
      <TopoPagina
        titulo={`${evento.nome} ${evento.edicao}`}
        subtitulo={`Resultados · ${evento.periodo}`}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/resultados", rotulo: "Resultados" },
        ]}
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-2">
        {resultados.map((r) => (
          <section key={`${r.modalidadeSlug}-${r.categoria}`} className="flex flex-col gap-3 rounded-2xl border border-linha bg-white p-5">
            <h2 className="text-lg font-bold text-azul-escuro">
              {buscarModalidadeDoEvento(evento, r.modalidadeSlug)?.nome} · {r.categoria}
            </h2>
            <ol className="flex flex-col gap-2">
              {r.classificacao.map((c) => (
                <li
                  key={c.posicao}
                  className={cx("flex items-center gap-3 rounded-xl px-3 py-2", c.posicao <= 3 ? podio[c.posicao - 1] : "text-tinta-2")}
                >
                  <span className="w-8 shrink-0 text-center font-bold">{c.posicao}º</span>
                  <span className={cx(c.posicao <= 3 && "font-semibold")}>{c.nome}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

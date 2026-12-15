import Link from "next/link";
import { Suspense } from "react";
import { CardModalidade } from "@/components/site/CardModalidade";
import { SecaoFotos } from "@/components/site/galeria/SecaoFotos";
import { Icone } from "@/components/ui/Icone";
import type { Evento } from "@/lib/tipos";
import { botaoTopo, CabecalhoEvento } from "./CabecalhoEvento";
import { PlacarAoVivo } from "./PlacarAoVivo";

/** Página padrão de um evento do portal (os que não têm página própria, como o Festival). */
export function PaginaEvento({ evento, totalResultados }: { evento: Evento; totalResultados: number }) {
  const temResultados = evento.situacao === "encerrado" && totalResultados > 0;

  return (
    <>
      <CabecalhoEvento
        evento={evento}
        acoes={
          temResultados ? (
            <Link href={`/resultados/${evento.slug}`} className={botaoTopo.principal}>
              Ver resultados
            </Link>
          ) : evento.situacao === "aberto" ? (
            <Link href="#modalidades" className={botaoTopo.principal}>
              Escolher modalidade
            </Link>
          ) : undefined
        }
      />

      <Suspense fallback={null}>
        <PlacarAoVivo eventoSlug={evento.slug} modalidades={evento.modalidades} />
      </Suspense>

      <section id="modalidades" aria-labelledby="titulo-modalidades" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
          <h2 id="titulo-modalidades" className="text-4xl font-bold text-marinho">
            Modalidades
          </h2>
          <span className="text-sm text-tinta-3">
            {evento.modalidades.length} {evento.modalidades.length === 1 ? "modalidade" : "modalidades"}
          </span>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {evento.modalidades.map((m) => (
            <CardModalidade key={m.id} modalidade={m} />
          ))}
        </div>
        {temResultados && (
          <Link href={`/resultados/${evento.slug}`} className="mt-8 inline-flex min-h-11 items-center gap-2 font-semibold text-azul hover:underline">
            <Icone nome="grafico" tamanho={18} /> Resultados deste evento
          </Link>
        )}
      </section>

      <Suspense fallback={null}>
        <SecaoFotos eventoSlug={evento.slug} />
      </Suspense>
    </>
  );
}

import Image from "next/image";
import Link from "next/link";
import { estiloFaixa } from "@/components/site/eventos/CardEvento";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Evento } from "@/lib/tipos";

/** Bloco de destaque da home: o evento principal do momento, com a identidade dele. */
export function DestaqueEvento({ evento }: { evento: Evento }) {
  const faixa = estiloFaixa(evento);

  return (
    <section aria-labelledby="titulo-destaque" className={cx("overflow-hidden", faixa.className)} style={faixa.style}>
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto] md:py-14">
        <div className="flex flex-col items-start gap-4">
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider">Em destaque</span>
          <h1 id="titulo-destaque" className="text-4xl font-bold leading-tight sm:text-5xl">
            {evento.nome} {evento.edicao}
          </h1>
          <p className="max-w-xl text-base opacity-90 sm:text-lg">{evento.resumo}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold">
            <li className="flex items-center gap-1.5">
              <Icone nome="calendario" tamanho={16} /> {evento.periodo}
            </li>
            <li className="flex items-center gap-1.5">
              <Icone nome="pino" tamanho={16} /> {evento.local}
            </li>
          </ul>
          <Link
            href={`/eventos/${evento.slug}`}
            className="mt-1 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 font-bold text-tinta shadow-sm hover:bg-white/90"
          >
            {evento.situacao === "aberto" ? "Inscreva-se" : "Conheça o evento"} <Icone nome="seta" tamanho={18} />
          </Link>
        </div>
        {evento.identidade?.logo && (
          <Image
            src={evento.identidade.logo}
            alt=""
            width={900}
            height={740}
            priority
            className="mx-auto h-auto w-48 drop-shadow-[0_6px_0_rgba(35,31,32,0.18)] md:w-72"
          />
        )}
      </div>
    </section>
  );
}

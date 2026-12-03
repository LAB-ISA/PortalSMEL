import Link from "next/link";
import { CardModalidade } from "@/components/site/CardModalidade";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { resultadosDoEvento } from "@/lib/dados";
import type { Evento } from "@/lib/tipos";
import { estiloFaixa, rotuloSituacao } from "./CardEvento";

/** Página padrão de um evento do portal (os que não têm página própria, como o Festival). */
export function PaginaEvento({ evento }: { evento: Evento }) {
  const faixa = estiloFaixa(evento);
  const situacao = rotuloSituacao[evento.situacao];
  const temResultados = evento.situacao === "encerrado" && resultadosDoEvento(evento.slug).length > 0;

  return (
    <>
      <section className={faixa.className} style={faixa.style}>
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:px-6 sm:py-10">
          <nav aria-label="Você está em" className="flex items-center gap-1 text-sm font-semibold opacity-90">
            <Link href="/eventos" className="flex items-center gap-1 hover:underline">
              <Icone nome="seta" tamanho={14} className="rotate-180" /> Eventos
            </Link>
          </nav>
          <span className={cx("self-start rounded-full px-2.5 py-1 text-xs font-bold", situacao.classe)}>{situacao.rotulo}</span>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
            {evento.nome} {evento.edicao}
          </h1>
          <p className="max-w-2xl text-base opacity-90">{evento.resumo}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold">
            <li className="flex items-center gap-1.5">
              <Icone nome="calendario" tamanho={16} /> {evento.periodo}
            </li>
            <li className="flex items-center gap-1.5">
              <Icone nome="pino" tamanho={16} /> {evento.local}
            </li>
            {evento.situacao !== "encerrado" && (
              <li className="flex items-center gap-1.5">
                <Icone nome="relogio" tamanho={16} /> Inscrições até {evento.inscricoesAte}
              </li>
            )}
          </ul>
        </div>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        {temResultados && (
          <Link
            href={`/resultados/${evento.slug}`}
            className="flex items-center justify-between gap-3 rounded-2xl bg-verde-claro p-4 font-bold text-verde-escuro hover:underline"
          >
            <span className="flex items-center gap-2">
              <Icone nome="grafico" /> Veja os resultados deste evento
            </span>
            <Icone nome="seta" />
          </Link>
        )}
        <h2 className="text-2xl font-bold text-azul-escuro sm:text-3xl">Modalidades</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {evento.modalidades.map((m) => (
            <CardModalidade key={m.id} modalidade={m} />
          ))}
        </div>
      </div>
    </>
  );
}

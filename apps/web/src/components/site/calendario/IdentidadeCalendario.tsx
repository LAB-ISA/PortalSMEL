import Image from "next/image";
import Link from "next/link";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { cx } from "@/lib/estilos";
import { horaInicio, type ItemAgenda } from "@/lib/portal";
import { inscricaoDaProva, type MinhaInscricaoNaProva } from "@/lib/minhasProvas";
import { proximaDepoisDeHoje } from "@/lib/contagem";
import { ehDoFestival } from "@/lib/temaEvento";
import type { EventoDoMes } from "./CarrosselEventosMes";

/** Logo do Festival em tamanho de marca de dia (decorativa: o texto do dia já diz que é do Festival). */
export function MiniLogoFestival({ className }: { className?: string }) {
  return <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className={cx("h-auto shrink-0", className)} />;
}

const linhaProva = (p: ItemAgenda) => [horaInicio(p.horario) && `às ${horaInicio(p.horario)}`, p.local].filter(Boolean).join(", ");

/**
 * Topo do Calendário. Em dia de prova do Festival de Verão, a página veste o Festival: roxo, logo, ondas no rosa
 * e as provas do dia. Nos outros dias, o topo do portal (foto e onda), como as outras páginas.
 */
export function TopoCalendario({ foto, provasDeHoje }: { foto?: string; provasDeHoje: ItemAgenda[] }) {
  const doFestival = provasDeHoje.filter(ehDoFestival);
  if (doFestival.length === 0) {
    return (
      <TopoPagina
        titulo="Calendário"
        subtitulo="Todas as provas e eventos da Secretaria."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem={foto}
        onda
      />
    );
  }
  return (
    <section className="tema-festival relative isolate corte-onda bg-roxo text-white">
      <Image src="/marca/ondas.png" alt="" fill sizes="100vw" priority className="-z-20 object-cover object-bottom opacity-30 mix-blend-soft-light" />
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 pb-24 pt-6 sm:px-6 sm:pb-32 sm:pt-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-start gap-3">
          <nav aria-label="Você está em" className="flex items-center gap-1 text-sm text-white/80">
            <Link href="/" className="-my-3 inline-block py-3 hover:text-white hover:underline">
              Início
            </Link>
            <Icone nome="seta" tamanho={12} />
            <span aria-current="page" className="font-semibold text-white">
              Calendário
            </span>
          </nav>
          <p className="inline-flex items-center gap-2 rounded-full bg-amarelo px-3 py-1 text-sm font-bold text-tinta">
            <Icone nome="sol" tamanho={16} traco={2.2} /> Hoje tem Festival de Verão
          </p>
          <h1 className="titulo text-5xl leading-[1.02] [text-shadow:0_2px_14px_rgb(60_8_72/0.45)] sm:text-6xl">Calendário</h1>
          <ul className="flex flex-col gap-1 text-base sm:text-lg">
            {doFestival.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="font-bold underline decoration-white/50 underline-offset-4 hover:decoration-white">
                  {p.titulo}
                </Link>{" "}
                <span className="text-white/90">{linhaProva(p)}</span>
              </li>
            ))}
          </ul>
        </div>
        <span className="flex size-36 shrink-0 items-center justify-center rounded-full bg-white/90 shadow-[0_6px_0_rgb(35_31_32/0.18)] sm:size-44">
          <MiniLogoFestival className="w-28 sm:w-34" />
        </span>
      </div>
      <OndaSaquarema corFundo="fa2a65" />
    </section>
  );
}

/** "Hoje" no alto do calendário, quando há prova hoje: no visual do Festival se alguma prova for dele. */
export function PainelHoje({
  provas,
  minhas,
  hoje,
  datasPorEvento,
}: {
  provas: ItemAgenda[];
  minhas?: Map<string, MinhaInscricaoNaProva>;
  hoje?: string;
  /** Todas as datas de prova de cada evento, para dizer quando é a próxima. */
  datasPorEvento?: Map<string, string[]>;
}) {
  if (provas.length === 0) return null;
  const festival = provas.some(ehDoFestival);
  return (
    <section
      aria-labelledby="titulo-hoje"
      className={cx(
        "flex flex-col gap-3 rounded-md p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5",
        festival ? "bg-linear-to-r from-pink-escuro to-roxo text-white" : "border-2 border-linha bg-white",
      )}
    >
      {festival ? (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white">
          <MiniLogoFestival className="w-12" />
        </span>
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-nevoa text-marinho" aria-hidden>
          <Icone nome="calendario" tamanho={24} />
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="titulo-hoje" className={cx("text-lg font-bold", !festival && "text-marinho")}>
          Hoje tem prova
        </h2>
        <ul className="flex flex-col gap-0.5 text-sm">
          {provas.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className={cx("font-bold underline underline-offset-4", festival ? "decoration-white/50" : "text-azul-escuro")}>
                {p.titulo}
              </Link>
              <span className={festival ? "text-white/90" : "text-tinta-2"}>
                {" "}
                {[linhaProva(p), !ehDoFestival(p) && p.evento].filter(Boolean).join(" · ")}
              </span>
              <a
                href={`/agenda/${p.eventoSlug}/${p.modalidadeSlug}`}
                download
                className={cx("ml-2 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4", festival ? "decoration-white/50" : "text-azul-escuro")}
              >
                <Icone nome="calendario" tamanho={13} /> Adicionar ao calendário<span className="sr-only">: {p.titulo} (.ics)</span>
              </a>
              {minhas && inscricaoDaProva(minhas, p) && (
                <Link
                  href={inscricaoDaProva(minhas, p)!.href}
                  className={cx(
                    "ml-2 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-bold hover:underline",
                    festival ? "bg-white text-pink-profundo" : "bg-verde-claro text-verde-escuro",
                  )}
                >
                  <Icone nome="check" tamanho={12} traco={2.6} /> Inscrito · {inscricaoDaProva(minhas, p)!.situacao}<span className="sr-only"> (você está inscrito)</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
        {hoje && datasPorEvento && (
          <p className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold", festival ? "text-white" : "text-tinta-2")}>
            {[...new Map(provas.map((p) => [p.eventoSlug, p])).values()].map((p) => (
              <span key={p.eventoSlug} className="inline-flex items-center gap-1.5">
                <Icone nome="relogio" tamanho={15} />
                {ehDoFestival(p) ? "Festival de Verão" : p.evento}: {proximaDepoisDeHoje(datasPorEvento.get(p.eventoSlug) ?? [], hoje).toLowerCase()}
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}

/** Eventos com prova no mês, para o carrossel acima da grade: o Festival primeiro, depois os outros pela primeira data. */
export function eventosDoMes(itens: ItemAgenda[]): EventoDoMes[] {
  const porEvento = new Map<string, EventoDoMes>();
  for (const i of itens) {
    const e = porEvento.get(i.eventoSlug) ?? { slug: i.eventoSlug, nome: i.evento, cor: i.cor, festival: ehDoFestival(i), dias: [] };
    const dia = Number(i.dataISO.slice(8, 10));
    if (!e.dias.includes(dia)) e.dias.push(dia);
    porEvento.set(i.eventoSlug, e);
  }
  return [...porEvento.values()]
    .map((e) => ({ ...e, dias: e.dias.sort((a, b) => a - b) }))
    .sort((a, b) => Number(b.festival) - Number(a.festival) || a.dias[0] - b.dias[0]);
}

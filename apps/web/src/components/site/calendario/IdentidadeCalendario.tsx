import Image from "next/image";
import Link from "next/link";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { botao, cx } from "@/lib/estilos";
import { horaInicio, nomesMeses, SLUG_FESTIVAL, type ItemAgenda } from "@/lib/portal";
import { ehDoFestival } from "@/lib/temaEvento";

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
export function PainelHoje({ provas }: { provas: ItemAgenda[] }) {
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
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Faixa do Festival no mês que tem prova dele: a logo, os dias de prova e o atalho para a página do Festival. */
export function FaixaFestivalDoMes({ itens, mes }: { itens: ItemAgenda[]; mes: number }) {
  const dias = [...new Set(itens.filter(ehDoFestival).map((i) => Number(i.dataISO.slice(8, 10))))].sort((a, b) => a - b);
  if (dias.length === 0) return null;
  const lista = dias.length > 1 ? `${dias.slice(0, -1).join(", ")} e ${dias.at(-1)}` : `${dias[0]}`;
  return (
    <section
      aria-label="Festival de Verão neste mês"
      className="tema-festival relative isolate flex flex-col gap-4 overflow-hidden rounded-md bg-roxo p-4 text-white sm:flex-row sm:items-center sm:p-5"
    >
      <Image src="/marca/ondas.png" alt="" fill sizes="(min-width: 1152px) 1104px, 100vw" className="-z-10 object-cover opacity-25 mix-blend-soft-light" />
      <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white">
        <MiniLogoFestival className="w-12" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="titulo text-2xl leading-tight">Festival de Verão em {nomesMeses[mes - 1]}</p>
        <p className="text-sm text-white/90">
          {dias.length === 1 ? "Dia" : "Dias"} de prova: {lista}. Os dias do Festival estão marcados na grade.
        </p>
      </div>
      <Link href={`/eventos/${SLUG_FESTIVAL}`} className={cx(botao("festival", "sm"), "min-h-11 shrink-0 self-start px-5 sm:self-auto")}>
        Ver o Festival
      </Link>
    </section>
  );
}

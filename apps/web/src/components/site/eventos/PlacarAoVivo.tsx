import { ROTULO_ESTADO_PARTIDA, ROTULO_SITUACAO_AO_VIVO, type AoVivoCategoria, type Modalidade, type PartidaPublica } from "@festival-de-verao/shared-types";
import { connection } from "next/server";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { buscarAoVivo } from "@/lib/api/ao-vivo";
import { horaDeBrasilia, placarTexto, quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { agruparAoVivoPorModalidade, categoriaAberta, proximaEmDestaque, resumoCategoriaAoVivo } from "@/lib/placarAoVivo";
import { AtualizarAoVivo } from "./AtualizarAoVivo";

const SELO = {
  em_andamento: "bg-verde-claro text-verde-escuro",
  sorteado: "bg-azul-claro text-azul-escuro",
  encerrado: "bg-nevoa text-tinta-2",
} as const;

/** Partida em andamento (o mesário já lançou placar parcial) ou pausada. Hora marcada sozinha não é início. */
function EmAndamento({ p }: { p: PartidaPublica }) {
  const onde = quandoOnde(p);
  return (
    <li className="flex flex-col gap-1 rounded-xl border-2 border-pink-escuro bg-pink-claro px-3 py-2">
      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-pink-profundo">
        {p.estado === "em_andamento" ? <span aria-hidden className="size-2 rounded-full bg-pink-escuro motion-safe:animate-pulse" /> : <Icone nome="pausar" tamanho={13} />}
        {p.estado === "em_andamento" ? "Ao vivo" : ROTULO_ESTADO_PARTIDA[p.estado]}
        <span className="font-semibold normal-case tracking-normal text-tinta-2">
          · {p.rotulo}
          {onde ? ` · ${onde}` : ""}
        </span>
      </span>
      <span className="flex items-center justify-between gap-3 font-semibold">
        <span className="min-w-0">
          {p.a} <span className="font-normal text-tinta-3">×</span> {p.b}
        </span>
        {p.placar && <span className="shrink-0 text-lg font-bold tabular-nums text-marinho">{placarTexto(p)}</span>}
      </span>
    </li>
  );
}

/** A próxima partida, em destaque: quem joga, hora e quadra. É "próxima", nunca "começou". */
function ProximaDestaque({ p }: { p: PartidaPublica }) {
  const onde = quandoOnde(p);
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-azul/40 bg-azul-claro px-3 py-2.5">
      <span className="text-xs font-bold uppercase tracking-wide text-azul-escuro">Próxima partida · {p.rotulo}</span>
      <span className="font-bold text-marinho">
        {p.a} <span className="font-normal text-tinta-3">×</span> {p.b}
      </span>
      <span className={cx("flex items-center gap-1.5 text-sm", onde ? "font-semibold text-azul-escuro" : "text-tinta-2")}>
        <Icone nome="relogio" tamanho={15} /> {onde || "Hora e quadra a definir"}
      </span>
    </div>
  );
}

function Proxima({ p }: { p: PartidaPublica }) {
  const onde = quandoOnde(p);
  return (
    <li className="flex flex-col gap-0.5 rounded-xl bg-nevoa px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="min-w-0 font-semibold">
        {p.a} <span className="font-normal text-tinta-3">×</span> {p.b}
        <span className="ml-2 text-xs font-normal text-tinta-3">{p.rotulo}</span>
      </span>
      <span className={cx("shrink-0 text-sm", onde ? "font-semibold text-azul-escuro" : "text-tinta-3")}>{onde || "Hora e quadra a definir"}</span>
    </li>
  );
}

function Recente({ p }: { p: PartidaPublica }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-1">
      <span className="min-w-0">
        <span className={cx(p.vencedor === "a" && "font-bold")}>{p.a}</span> <span className="text-tinta-3">×</span>{" "}
        <span className={cx(p.vencedor === "b" && "font-bold")}>{p.b}</span>
        <span className="ml-2 text-xs text-tinta-3">
          {p.rotulo}
          {/* Hora só quando é conhecida: placar antigo fica sem hora (nada inventado). */}
          {p.finalizadaEm && <> · às {horaDeBrasilia(p.finalizadaEm)}</>}
        </span>
      </span>
      <span className="text-sm font-bold tabular-nums text-marinho">{placarTexto(p)}</span>
    </li>
  );
}

function CategoriaAoVivo({ c }: { c: AoVivoCategoria }) {
  const destaque = proximaEmDestaque(c);
  const demais = destaque ? c.proximas.slice(1) : c.proximas;
  return (
    <details open={categoriaAberta(c)} className="group cartao overflow-hidden" aria-label={`${c.modalidade} · ${c.categoria}`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-nevoa/60 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-azul [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-bold text-marinho">{c.categoria}</span>
            <span className={cx("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", SELO[c.situacao])}>{ROTULO_SITUACAO_AO_VIVO[c.situacao]}</span>
          </span>
          <span className="truncate text-sm text-tinta-2 group-open:hidden">{resumoCategoriaAoVivo(c)}</span>
        </span>
        <Icone nome="chevron" tamanho={20} className="shrink-0 text-tinta-2 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="grid gap-x-6 gap-y-3 border-t border-linha px-4 pb-4 pt-3 md:grid-cols-2">
        {c.campeao && (
          <p className="flex items-center gap-2 rounded-xl bg-amarelo-claro px-3 py-2 font-bold text-marinho md:col-span-2">
            <Icone nome="trofeu" tamanho={20} /> Campeão: {c.campeao}
          </p>
        )}
        {c.emAndamento.length > 0 && (
          <ul className="flex flex-col gap-1.5 md:col-span-2" aria-label="Partidas em andamento">
            {c.emAndamento.map((p) => (
              <EmAndamento key={p.id} p={p} />
            ))}
          </ul>
        )}
        {(destaque || demais.length > 0) && (
          <div className="flex flex-col gap-3">
        {destaque && <ProximaDestaque p={destaque} />}
        {demais.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-3">Depois</h4>
            <ul className="flex flex-col gap-1.5">
              {demais.map((p) => (
                <Proxima key={p.id} p={p} />
              ))}
            </ul>
          </div>
        )}
          </div>
        )}
        {c.recentes.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-3">Últimos resultados</h4>
            <ul className="flex flex-col gap-1.5 text-sm">
              {c.recentes.map((p) => (
                <Recente key={p.id} p={p} />
              ))}
            </ul>
          </div>
        )}
        <p className="text-xs text-tinta-3 md:col-span-2">
          {c.encerradas} de {c.total} {c.total === 1 ? "partida encerrada" : "partidas encerradas"}.
        </p>
      </div>
    </details>
  );
}

/**
 * Placar ao vivo da página do evento, organizado por modalidade. A categoria em andamento abre sozinha; a encerrada e
 * a que ainda não começou ficam fechadas, com uma linha de resumo. Vem do chaveamento do painel (o placar aparece
 * assim que o mesário salva) e some quando nenhuma categoria foi sorteada. Atualiza sozinho.
 */
export async function PlacarAoVivo({
  eventoSlug,
  tema = "portal",
  modalidades = [],
}: {
  eventoSlug: string;
  tema?: "portal" | "festival";
  /** Modalidades do evento, para o ícone de cada uma (sem elas, aparece o troféu). */
  modalidades?: Pick<Modalidade, "slug" | "pictograma" | "icone">[];
}) {
  await connection();
  const aoVivo = await buscarAoVivo(eventoSlug);
  if (!aoVivo || aoVivo.categorias.length === 0) return null;
  const rolando = aoVivo.categorias.some((c) => c.situacao === "em_andamento");
  const grupos = agruparAoVivoPorModalidade(aoVivo.categorias);
  const icones = new Map(modalidades.map((m) => [m.slug, m]));

  return (
    <section id="ao-vivo" aria-labelledby="titulo-ao-vivo" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
      <AtualizarAoVivo eventoSlug={eventoSlug} versao={aoVivo.versao} />
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
        <h2 id="titulo-ao-vivo" className={cx("flex items-center gap-3", tema === "festival" ? "titulo text-3xl text-roxo sm:text-4xl" : "text-4xl font-bold text-marinho")}>
          Placar ao vivo
          {rolando && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-escuro px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
              <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" /> Ao vivo
            </span>
          )}
        </h2>
        <span className="text-sm text-tinta-3">Última atualização às {horaDeBrasilia(aoVivo.atualizadoEm)}</span>
      </div>
      <div className="flex flex-col gap-6">
        {grupos.map((g) => {
          const m = icones.get(g.modalidadeSlug);
          const id = `ao-vivo-${g.modalidadeSlug}`;
          return (
            <section key={g.modalidadeSlug} aria-labelledby={id} className="flex flex-col gap-2">
              <h3 id={id} className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-azul-claro text-azul-escuro">
                  {m ? <PictogramaModalidade modalidade={m} tamanho={20} /> : <Icone nome="trofeu" tamanho={18} />}
                </span>
                <span className="flex flex-col">
                  <span className="text-lg font-bold leading-tight text-marinho">{g.modalidade}</span>
                  <span className="text-xs text-tinta-2">
                    {g.categorias.length} {g.categorias.length === 1 ? "categoria" : "categorias"}
                    {g.emAndamento > 0 && ` · ${g.emAndamento} em andamento`}
                    {g.encerradas > 0 && ` · ${g.encerradas} ${g.encerradas === 1 ? "encerrada" : "encerradas"}`}
                  </span>
                </span>
              </h3>
              <div className="flex flex-col gap-2">
                {g.categorias.map((c) => (
                  <CategoriaAoVivo key={c.categoriaId} c={c} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}

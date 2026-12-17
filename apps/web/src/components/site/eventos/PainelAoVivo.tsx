"use client";

import { ROTULO_ESTADO_PARTIDA, type AoVivoCategoria, type AoVivoEvento, type Modalidade, type PartidaPublica } from "@festival-de-verao/shared-types";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { placarTexto, quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { agruparAoVivoPorModalidade } from "@/lib/placarAoVivo";
import { useAoVivo } from "./useAoVivo";

export type IconeDaModalidade = Pick<Modalidade, "slug" | "pictograma" | "icone">;

/** Partida acontecendo agora (ou pausada): o placar no meio, um lado de cada vez. */
function Placar({ p }: { p: PartidaPublica }) {
  const rolando = p.estado === "em_andamento";
  const onde = quandoOnde(p);
  const nome = "min-w-0 text-base font-bold leading-tight text-marinho [overflow-wrap:anywhere] sm:text-xl";
  return (
    <li className="flex flex-col items-center gap-2">
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <span className={cx(nome, "text-right")}>{p.a}</span>
        <span className="rounded-2xl bg-marinho px-4 py-2 text-3xl font-bold leading-none tabular-nums text-white sm:px-6 sm:text-5xl">
          {p.placar ? `${p.placar.a} × ${p.placar.b}` : "×"}
        </span>
        <span className={nome}>{p.b}</span>
      </div>
      <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-tinta-2">
        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase", rolando ? "bg-pink-escuro text-white" : "bg-amarelo-claro text-amarelo-profundo")}>
          {rolando && <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" />}
          {rolando ? "Ao vivo" : ROTULO_ESTADO_PARTIDA[p.estado]}
        </span>
        {onde}
      </p>
    </li>
  );
}

/** Uma linha da lista recolhida: quem joga e, à direita, o placar ou a hora e o lugar. */
function Linha({ p }: { p: PartidaPublica }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0 text-tinta-2">
        <span className={cx(p.vencedor === "a" && "font-bold text-marinho")}>{p.a}</span> ×{" "}
        <span className={cx(p.vencedor === "b" && "font-bold text-marinho")}>{p.b}</span>
        {p.estado === "em_revisao" && <span className="text-xs"> · em revisão</span>}
      </span>
      <span className="shrink-0 text-right font-bold tabular-nums text-marinho">{p.placar ? placarTexto(p) : quandoOnde(p) || "A definir"}</span>
    </li>
  );
}

/**
 * Um cartão por categoria, com uma informação só: o placar de agora, o campeão ou o próximo jogo. O resto fica
 * recolhido em "Ver todos os jogos".
 */
function CartaoCategoria({ c, icone }: { c: AoVivoCategoria; icone: IconeDaModalidade | undefined }) {
  const aoVivo = c.emAndamento.length > 0;
  const proxima = !aoVivo && !c.campeao ? c.proximas[0] : undefined;
  const depois = proxima ? c.proximas.slice(1) : c.proximas;
  return (
    <div role="group" aria-label={`${c.modalidade} · ${c.categoria}`} className={cx("cartao flex flex-col gap-4 p-4 sm:p-5", aoVivo && "ring-2 ring-pink-escuro md:col-span-2")}>
      <h3 className="flex items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-azul-claro text-azul-escuro">
          {icone ? <PictogramaModalidade modalidade={icone} tamanho={20} /> : <Icone nome="trofeu" tamanho={18} />}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold leading-tight text-marinho">{c.modalidade}</span>
          <span className="truncate text-xs font-normal text-tinta-2">{c.categoria}</span>
        </span>
      </h3>

      {aoVivo ? (
        <ul className="flex flex-col gap-4" aria-label="Partidas em andamento">
          {c.emAndamento.map((p) => (
            <Placar key={p.id} p={p} />
          ))}
        </ul>
      ) : c.campeao ? (
        <p className="flex items-center gap-3 rounded-xl bg-amarelo-claro px-4 py-3 text-marinho">
          <Icone nome="trofeu" tamanho={26} className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold">Campeão</span>
            <span className="text-lg font-bold leading-tight">{c.campeao}</span>
          </span>
        </p>
      ) : proxima ? (
        <p className="flex flex-col gap-1 rounded-xl bg-nevoa px-4 py-3">
          <span className="text-xs font-semibold text-azul-escuro">Próximo jogo{quandoOnde(proxima) && ` · ${quandoOnde(proxima)}`}</span>
          <span className="text-lg font-bold leading-tight text-marinho">
            {proxima.a} <span className="font-normal text-tinta-2">×</span> {proxima.b}
          </span>
        </p>
      ) : (
        <p className="rounded-xl bg-nevoa px-4 py-3 text-sm text-tinta-2">
          {c.encerradas} de {c.total} {c.total === 1 ? "partida encerrada" : "partidas encerradas"}.
        </p>
      )}

      {(depois.length > 0 || c.recentes.length > 0) && (
        <details className="group mt-auto">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-azul-escuro [&::-webkit-details-marker]:hidden">
            Ver todos os jogos
            <Icone nome="chevron" tamanho={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="flex flex-col gap-3 border-t border-linha pt-2 text-sm">
            {depois.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-2">Depois</h4>
                <ul className="divide-y divide-linha">
                  {depois.map((p) => (
                    <Linha key={p.id} p={p} />
                  ))}
                </ul>
              </div>
            )}
            {c.recentes.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-2">Resultados</h4>
                <ul className="divide-y divide-linha">
                  {c.recentes.map((p) => (
                    <Linha key={p.id} p={p} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

/** O bloco do placar ao vivo: começa com o que o servidor montou e se atualiza sozinho, sem recarregar a página. */
export function PainelAoVivo({
  eventoSlug,
  inicial,
  tema,
  modalidades,
}: {
  eventoSlug: string;
  inicial: AoVivoEvento;
  tema: "portal" | "festival";
  modalidades: IconeDaModalidade[];
}) {
  const aoVivo = useAoVivo(eventoSlug, inicial);
  if (aoVivo.categorias.length === 0) return null;
  const rolando = aoVivo.categorias.some((c) => c.situacao === "em_andamento");
  // As que estão em andamento vêm primeiro.
  const categorias = agruparAoVivoPorModalidade(aoVivo.categorias).flatMap((g) => g.categorias);
  const icones = new Map(modalidades.map((m) => [m.slug, m]));

  return (
    <section id="ao-vivo" aria-labelledby="titulo-ao-vivo" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
      <div className="mb-5 flex flex-wrap items-baseline gap-2 border-b-2 border-marinho pb-2">
        <h2 id="titulo-ao-vivo" className={cx("flex items-center gap-3", tema === "festival" ? "titulo text-3xl text-roxo sm:text-4xl" : "text-4xl font-bold text-marinho")}>
          Placar ao vivo
          {rolando && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-escuro px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
              <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" /> Ao vivo
            </span>
          )}
        </h2>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {categorias.map((c) => (
          <CartaoCategoria key={c.categoriaId} c={c} icone={icones.get(c.modalidadeSlug)} />
        ))}
      </div>
    </section>
  );
}

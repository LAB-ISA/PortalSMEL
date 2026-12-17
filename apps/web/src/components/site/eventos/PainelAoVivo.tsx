"use client";

import { ROTULO_ESTADO_PARTIDA, type AoVivoCategoria, type AoVivoEvento, type Modalidade, type PartidaPublica, numerosDoPlacar, resumoDosSets } from "@festival-de-verao/shared-types";
import type { LinhaBateria } from "@festival-de-verao/shared-types";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { placarTexto, quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { agruparAoVivoPorModalidade } from "@/lib/placarAoVivo";
import { useAoVivo } from "./useAoVivo";

export type IconeDaModalidade = Pick<Modalidade, "slug" | "pictograma" | "icone">;

/** As cores de cada visual: o do festival (roxo e rosa) e o do portal (marinho). */
const CORES = {
  festival: { aoVivo: "bg-linear-to-br from-roxo to-pink-profundo", cartao: "bg-areia", icone: "bg-roxo text-white", destaque: "text-roxo", numero: "text-roxo" },
  portal: { aoVivo: "bg-linear-to-br from-marinho to-marinho-2", cartao: "bg-nevoa", icone: "bg-marinho text-white", destaque: "text-azul-escuro", numero: "text-marinho" },
} as const;

type Cores = (typeof CORES)[keyof typeof CORES];

/** Partida acontecendo agora (ou pausada), sobre o fundo colorido: nomes dos lados e os pontos no meio. */
function Placar({ p, cores }: { p: PartidaPublica; cores: Cores }) {
  const rolando = p.estado === "em_andamento";
  const onde = quandoOnde(p);
  const nome = "min-w-0 text-base font-bold leading-tight [overflow-wrap:anywhere] sm:text-2xl";
  const caixa = cx("flex min-w-[1.6em] justify-center rounded-2xl bg-white px-2 py-2 text-4xl font-bold leading-none tabular-nums sm:px-3 sm:text-6xl", cores.numero);
  return (
    <li className="flex flex-col items-center gap-3">
      <p className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold">
        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wide", rolando ? "bg-amarelo text-tinta" : "bg-white text-tinta")}>
          {rolando && <span aria-hidden className="size-2 rounded-full bg-pink-escuro motion-safe:animate-pulse" />}
          {rolando ? "Ao vivo" : ROTULO_ESTADO_PARTIDA[p.estado]}
        </span>
        {onde}
      </p>
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-5">
        <span className={cx(nome, "text-right")}>{p.a}</span>
        {p.placar ? (
          <span className="flex items-center gap-1.5 sm:gap-2">
            <span className={caixa}>{numerosDoPlacar(p.placar).a}</span> <span className="text-xl font-bold sm:text-3xl">×</span> <span className={caixa}>{numerosDoPlacar(p.placar).b}</span>
          </span>
        ) : (
          <span className="text-3xl font-bold">×</span>
        )}
        <span className={nome}>{p.b}</span>
      </div>
      {p.placar && resumoDosSets(p.placar) && <p className="text-sm font-semibold tabular-nums">{resumoDosSets(p.placar)}</p>}
    </li>
  );
}

/** Uma linha da lista recolhida: quem joga e, à direita, o placar ou a hora e o lugar. */
function Linha({ p }: { p: PartidaPublica }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0 text-tinta-2">
        <span className={cx(p.vencedor === "a" && "font-bold text-tinta")}>{p.a}</span> ×{" "}
        <span className={cx(p.vencedor === "b" && "font-bold text-tinta")}>{p.b}</span>
        {p.estado === "em_revisao" && <span className="text-xs"> · em revisão</span>}
      </span>
      <span className="shrink-0 text-right font-bold tabular-nums text-tinta">{p.placar ? placarTexto(p) : quandoOnde(p) || "A definir"}</span>
    </li>
  );
}

/** Prova em baterias: quem está na água ou na raia agora (ou o pódio), e o resto recolhido. */
function CartaoProva({ c, icone, cores }: { c: AoVivoCategoria; icone: IconeDaModalidade | undefined; cores: Cores }) {
  const prova = c.prova!;
  const vez = prova.baterias.find((b) => b.id === prova.daVez);
  const aoVivo = !c.campeao && vez?.estado === "em_andamento";
  return (
    <div role="group" aria-label={`${c.modalidade} · ${c.categoria}`} className={cx("flex flex-col gap-4 rounded-3xl p-4 sm:p-5", aoVivo ? cx("text-white shadow-lg md:col-span-2", cores.aoVivo) : cores.cartao)}>
      <h3 className="flex items-center gap-2.5">
        <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-full", aoVivo ? "bg-white/15 text-white" : cores.icone)}>
          {icone ? <PictogramaModalidade modalidade={icone} tamanho={20} /> : <Icone nome="trofeu" tamanho={18} />}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold leading-tight">{c.modalidade}</span>
          <span className={cx("truncate text-xs font-normal", aoVivo ? "text-white/85" : "text-tinta-2")}>{c.categoria}</span>
        </span>
      </h3>

      {c.campeao ? (
        <ol className="flex flex-col gap-1 rounded-2xl bg-amarelo px-4 py-3 text-tinta">
          {prova.podio.map((x) => (
            <li key={x.nome} className={cx("flex items-center gap-2", x.posicao === 1 ? "text-lg font-bold" : "text-sm font-semibold")}>
              <span className="w-6 tabular-nums">{x.posicao}º</span>
              <span className="min-w-0 truncate">{x.nome}</span>
            </li>
          ))}
        </ol>
      ) : (
        vez && (
          <div className="flex flex-col gap-2 rounded-2xl bg-white px-4 py-3 text-tinta">
            <p className={cx("flex items-center gap-2 text-xs font-bold", cores.destaque)}>
              {aoVivo && <span aria-hidden className="size-2 rounded-full bg-pink-escuro motion-safe:animate-pulse" />}
              {[aoVivo ? "Ao vivo" : "A seguir", vez.rotulo, quandoOnde(vez)].filter(Boolean).join(" · ")}
            </p>
            <Marcas linhas={vez.linhas} />
          </div>
        )
      )}

      <details className="group mt-auto">
        <summary className={cx("flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold [&::-webkit-details-marker]:hidden", aoVivo ? "justify-center text-white" : cores.destaque)}>
          Ver todas as baterias
          <Icone nome="chevron" tamanho={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-tinta">
          {prova.baterias.map((b) => (
            <div key={b.id}>
              <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-2">{[b.rotulo, quandoOnde(b)].filter(Boolean).join(" · ")}</h4>
              <Marcas linhas={b.linhas} />
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function Marcas({ linhas }: { linhas: LinhaBateria[] }) {
  return (
    <ol className="divide-y divide-linha">
      {linhas.map((l) => (
        <li key={l.participanteId} className="flex items-baseline gap-2 py-1.5">
          <span className="w-6 shrink-0 tabular-nums text-tinta-2">{l.posicao ? `${l.posicao}º` : ""}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{l.nome}</span>
          {l.avanca && <span className="shrink-0 text-xs font-bold text-verde-escuro">passa</span>}
          <span className="shrink-0 font-bold tabular-nums">{l.marca}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Um cartão por categoria, com uma informação só: o placar de agora, o campeão ou o próximo jogo. O resto fica
 * recolhido em "Ver todos os jogos".
 */
function CartaoCategoria({ c, icone, cores }: { c: AoVivoCategoria; icone: IconeDaModalidade | undefined; cores: Cores }) {
  const aoVivo = c.emAndamento.length > 0;
  const proxima = !aoVivo && !c.campeao ? c.proximas[0] : undefined;
  const depois = proxima ? c.proximas.slice(1) : c.proximas;
  return (
    <div role="group" aria-label={`${c.modalidade} · ${c.categoria}`} className={cx("flex flex-col gap-4 rounded-3xl p-4 sm:p-5", aoVivo ? cx("text-white shadow-lg md:col-span-2", cores.aoVivo) : cores.cartao)}>
      <h3 className="flex items-center gap-2.5">
        <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-full", aoVivo ? "bg-white/15 text-white" : cores.icone)}>
          {icone ? <PictogramaModalidade modalidade={icone} tamanho={20} /> : <Icone nome="trofeu" tamanho={18} />}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold leading-tight">{c.modalidade}</span>
          <span className={cx("truncate text-xs font-normal", aoVivo ? "text-white/85" : "text-tinta-2")}>{c.categoria}</span>
        </span>
      </h3>

      {aoVivo ? (
        <ul className="flex flex-col gap-6" aria-label="Partidas em andamento">
          {c.emAndamento.map((p) => (
            <Placar key={p.id} p={p} cores={cores} />
          ))}
        </ul>
      ) : c.campeao ? (
        <p className="flex items-center gap-3 rounded-2xl bg-amarelo px-4 py-3 text-tinta">
          <Icone nome="trofeu" tamanho={26} className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold">Campeão</span>
            <span className="text-lg font-bold leading-tight">{c.campeao}</span>
          </span>
        </p>
      ) : proxima ? (
        <p className="flex flex-col gap-1 rounded-2xl bg-white px-4 py-3">
          <span className={cx("text-xs font-bold", cores.destaque)}>Próximo jogo{quandoOnde(proxima) && ` · ${quandoOnde(proxima)}`}</span>
          <span className="text-lg font-bold leading-tight text-tinta">
            {proxima.a} <span className="font-normal text-tinta-2">×</span> {proxima.b}
          </span>
        </p>
      ) : (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-tinta-2">
          {c.encerradas} de {c.total} {c.total === 1 ? "partida encerrada" : "partidas encerradas"}.
        </p>
      )}

      {(depois.length > 0 || c.recentes.length > 0) && (
        <details className="group mt-auto">
          <summary className={cx("flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold [&::-webkit-details-marker]:hidden", aoVivo ? "justify-center text-white" : cores.destaque)}>
            Ver todos os jogos
            <Icone nome="chevron" tamanho={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-tinta">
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
  modalidade,
  vazio,
}: {
  eventoSlug: string;
  inicial: AoVivoEvento;
  tema: "portal" | "festival";
  modalidades: IconeDaModalidade[];
  /** Só as categorias desta modalidade (página curta da modalidade). */
  modalidade?: string;
  /** O que mostrar enquanto não há nada sorteado; sem isto, o bloco some. */
  vazio?: string;
}) {
  const aoVivo = useAoVivo(eventoSlug, inicial);
  const visiveis = modalidade ? aoVivo.categorias.filter((c) => c.modalidadeSlug === modalidade) : aoVivo.categorias;
  if (visiveis.length === 0) return vazio ? <p className="mx-auto w-full max-w-6xl px-4 py-10 text-center text-tinta-2 sm:px-6">{vazio}</p> : null;
  const rolando = visiveis.some((c) => c.situacao === "em_andamento");
  // As que estão em andamento vêm primeiro.
  const categorias = agruparAoVivoPorModalidade(visiveis).flatMap((g) => g.categorias);
  const icones = new Map(modalidades.map((m) => [m.slug, m]));

  return (
    <section id="ao-vivo" aria-labelledby="titulo-ao-vivo" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
      <div className="mb-5 flex flex-wrap items-baseline gap-2">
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
          c.prova ? (
            <CartaoProva key={c.categoriaId} c={c} icone={icones.get(c.modalidadeSlug)} cores={CORES[tema]} />
          ) : (
            <CartaoCategoria key={c.categoriaId} c={c} icone={icones.get(c.modalidadeSlug)} cores={CORES[tema]} />
          )
        ))}
      </div>
    </section>
  );
}

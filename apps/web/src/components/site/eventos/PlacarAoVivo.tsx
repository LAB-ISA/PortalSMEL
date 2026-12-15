import { ROTULO_SITUACAO_AO_VIVO, type AoVivoCategoria, type PartidaPublica } from "@festival-de-verao/shared-types";
import { connection } from "next/server";
import { Icone } from "@/components/ui/Icone";
import { buscarAoVivo } from "@/lib/api/ao-vivo";
import { horaDeBrasilia, placarTexto, quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { AtualizarAoVivo } from "./AtualizarAoVivo";

const SELO = {
  em_andamento: "bg-verde-claro text-verde-escuro",
  sorteado: "bg-azul-claro text-azul-escuro",
  encerrado: "bg-nevoa text-tinta-2",
} as const;

function EmAndamento({ p }: { p: PartidaPublica }) {
  const onde = quandoOnde(p);
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-pink-escuro/30 bg-pink-claro/40 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-marinho">
          <span>
            {p.a} <span className="font-normal text-tinta-3">×</span> {p.b}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-pink-escuro px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            <span aria-hidden className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" /> Ao vivo
          </span>
        </div>
        <div className="text-xs text-tinta-3">
          {p.rotulo}
          {onde ? ` · ${onde}` : ""}
        </div>
      </div>
      <span className="shrink-0 text-base font-bold tabular-nums text-pink-profundo">{placarTexto(p)}</span>
    </li>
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
    <li className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="min-w-0">
        <span className={cx(p.vencedor === "a" && "font-bold")}>{p.a}</span> <span className="text-tinta-3">×</span>{" "}
        <span className={cx(p.vencedor === "b" && "font-bold")}>{p.b}</span>
        <span className="ml-2 text-xs text-tinta-3">{p.rotulo}</span>
      </span>
      <span className="shrink-0 text-sm font-bold tabular-nums text-marinho">{placarTexto(p)}</span>
    </li>
  );
}

function CartaoCategoria({ c }: { c: AoVivoCategoria }) {
  return (
    <article className="cartao flex flex-col gap-3 p-4 sm:p-5" aria-label={`${c.modalidade} · ${c.categoria}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-marinho">
          {c.modalidade} <span className="font-semibold text-tinta-2">· {c.categoria}</span>
        </h3>
        <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", SELO[c.situacao])}>{ROTULO_SITUACAO_AO_VIVO[c.situacao]}</span>
      </header>
      {c.campeao && (
        <p className="flex items-center gap-2 rounded-xl bg-amarelo-claro px-3 py-2 font-bold text-marinho">
          <Icone nome="trofeu" tamanho={20} /> Campeão: {c.campeao}
        </p>
      )}
      {c.emAndamento.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-pink-profundo">Em andamento</h4>
          <ul className="flex flex-col gap-1.5">
            {c.emAndamento.map((p) => (
              <EmAndamento key={p.id} p={p} />
            ))}
          </ul>
        </div>
      )}
      {c.proximas.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-tinta-3">Próximas partidas</h4>
          <ul className="flex flex-col gap-1.5">
            {c.proximas.map((p) => (
              <Proxima key={p.id} p={p} />
            ))}
          </ul>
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
      <p className="text-xs text-tinta-3">
        {c.encerradas} de {c.total} {c.total === 1 ? "partida encerrada" : "partidas encerradas"}.
      </p>
    </article>
  );
}

/**
 * Placar ao vivo da página do evento: por categoria com chave sorteada, as próximas partidas (com hora e quadra) e os
 * últimos resultados. Vem do chaveamento do painel; some quando nenhuma categoria foi sorteada. Atualiza sozinho.
 */
export async function PlacarAoVivo({ eventoSlug, tema = "portal" }: { eventoSlug: string; tema?: "portal" | "festival" }) {
  await connection();
  const aoVivo = await buscarAoVivo(eventoSlug);
  if (!aoVivo || aoVivo.categorias.length === 0) return null;
  const rolando = aoVivo.categorias.some((c) => c.situacao === "em_andamento");

  return (
    <section id="ao-vivo" aria-labelledby="titulo-ao-vivo" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
      <AtualizarAoVivo />
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
        <h2 id="titulo-ao-vivo" className={cx("flex items-center gap-3", tema === "festival" ? "titulo text-3xl text-roxo sm:text-4xl" : "text-4xl font-bold text-marinho")}>
          Placar ao vivo
          {rolando && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-escuro px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
              <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" /> Ao vivo
            </span>
          )}
        </h2>
        <span className="text-sm text-tinta-3">Atualizado às {horaDeBrasilia(aoVivo.atualizadoEm)}</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {aoVivo.categorias.map((c) => (
          <CartaoCategoria key={c.categoriaId} c={c} />
        ))}
      </div>
    </section>
  );
}

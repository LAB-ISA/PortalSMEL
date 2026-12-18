"use client";

import {
  montarChave,
  ROTULO_FORMATO_CHAVEAMENTO,
  type ChaveamentoAdmin,
  type FaseMontada,
  type GrupoMontado,
  type PartidaChave,
  numerosDoPlacar,
  resumoDosSets,
} from "@festival-de-verao/shared-types";
import { useEffect, useMemo, useRef } from "react";
import { Icone } from "@/components/ui/Icone";
import { quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { BotaoTelaCheia } from "./BotaoTelaCheia";
import { TelaoProva } from "./TelaoProva";
import { useTelao } from "./useTelao";

/** Quantas partidas cabem na faixa de cima. */
const DESTAQUES = 4;

interface Props {
  inicial: ChaveamentoAdmin;
  evento: string;
  /** A marca da Secretaria (montada no servidor). */
  children: React.ReactNode;
}

/** Uma linha de participante, com o placar grande à direita. */
function Lado({ p, lado, grande, compacto }: { p: PartidaChave; lado: "a" | "b"; grande?: boolean; compacto?: boolean }) {
  const venceu = p.vencedor === lado;
  const perdeu = !!p.vencedor && !venceu;
  return (
    <div className={cx("flex items-center justify-between gap-4", venceu && "text-amarelo", perdeu && "text-white/75")}>
      <span
        className={cx(
          "min-w-0 truncate font-bold",
          grande ? "text-[clamp(1rem,2.8vh,2rem)]" : "text-xl",
          !p[lado].participanteId && "font-normal italic",
        )}
      >
        {/* Na chave grande, "Vencedor de Quartas de final 2" não cabe. */}
        {compacto && !p[lado].participanteId && p.situacao !== "folga" ? "A definir" : p[lado].nome}
      </span>
      <span className={cx("shrink-0 font-bold leading-none tabular-nums", grande ? "text-[clamp(1.75rem,5vh,3.5rem)]" : "text-3xl")}>
        {p.placar ? numerosDoPlacar(p.placar)[lado] : ""}
        {p.placar?.penaltis && <span className="ml-2 text-[0.5em]">({p.placar.penaltis[lado]})</span>}
      </span>
    </div>
  );
}

function Jogo({ p, c, grande, compacto }: { p: PartidaChave; c: ChaveamentoAdmin; grande?: boolean; compacto?: boolean }) {
  const estado = c.registros?.[p.id]?.estado;
  const aoVivo = p.situacao === "em_andamento";
  const quando = c.agenda[p.id] ? quandoOnde(c.agenda[p.id]) : "";
  return (
    <div
      className={cx(
        "flex flex-col gap-1 rounded-2xl border-2 bg-marinho-2",
        grande ? "px-5 py-[1.2vh]" : compacto ? "px-3 py-1" : "px-4 py-2",
        aoVivo ? "border-pink" : p.situacao !== "folga" && "border-transparent",
        p.situacao === "folga" && "border-dashed border-white/30",
      )}
    >
      {/* Chave grande: o nome da fase já está no alto da coluna; a linha só aparece com o jogo acontecendo. */}
      <span className={cx("flex items-center justify-between gap-3 text-sm font-semibold text-azul-claro", compacto && !aoVivo && "sr-only")}>
        <span className="truncate">{[p.rotulo, quando, p.placar ? resumoDosSets(p.placar) : "", p.situacao === "folga" ? "folga, avança direto" : ""].filter(Boolean).join(" · ")}</span>
        {aoVivo && (
          <span
            className={cx(
              "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase",
              estado === "pausada" ? "bg-amarelo text-marinho" : "bg-pink-escuro text-white",
            )}
          >
            {estado === "pausada" ? "Pausada" : "Ao vivo"}
          </span>
        )}
      </span>
      <Lado p={p} lado="a" grande={grande} compacto={compacto} />
      <div className="h-px bg-white/15" />
      <Lado p={p} lado="b" grande={grande} compacto={compacto} />
    </div>
  );
}

function Grupo({ g }: { g: GrupoMontado }) {
  return (
    <section aria-label={g.nome} className="rounded-2xl bg-marinho-2 p-4">
      <h2 className="mb-2 text-2xl font-bold">{g.nome}</h2>
      <table className="w-full border-collapse text-left text-xl">
        <caption className="sr-only">Classificação do {g.nome}</caption>
        <thead>
          <tr className="border-b border-white/25 text-base text-azul-claro">
            {["#", "Participante", "P", "J", "V", "E", "D", "S"].map((t, i) => (
              <th key={t} scope="col" className={cx("px-2 py-1 font-semibold", i > 1 && "text-center")}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.tabela.map((l, i) => (
            <tr key={l.participanteId} className={cx("border-b border-white/10", i < g.classificados && "text-amarelo")}>
              <td className="px-2 py-1.5 tabular-nums">{i + 1}</td>
              <td className="max-w-80 truncate px-2 py-1.5 font-bold">{l.nome}</td>
              <td className="px-3 py-1.5 text-center text-2xl font-bold tabular-nums">{l.pontos}</td>
              {[l.jogos, l.vitorias, l.empates, l.derrotas, l.saldo].map((v, k) => (
                <td key={k} className="px-2 py-1.5 text-center tabular-nums">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * O placar de um jogo em destaque: nomes dos lados e os números grandes no meio, para ler da arquibancada. Usado
 * quando há um ou dois jogos; com mais, eles vão em cartões menores.
 */
function Placar({ p, c, dois }: { p: PartidaChave; c: ChaveamentoAdmin; dois: boolean }) {
  const estado = c.registros?.[p.id]?.estado;
  const aoVivo = p.situacao === "em_andamento";
  const quando = c.agenda[p.id] ? quandoOnde(c.agenda[p.id]) : "";
  const nome = (lado: "a" | "b") => (
    <span
      className={cx(
        "line-clamp-2 min-w-0 font-bold leading-tight [overflow-wrap:anywhere]",
        lado === "a" ? "text-right" : "text-left",
        dois ? "text-[clamp(1.125rem,3.4vh,2.5rem)]" : "text-[clamp(1.5rem,5.5vh,4.25rem)]",
      )}
    >
      {p[lado].nome}
    </span>
  );
  const numero = (lado: "a" | "b") => (
    <span
      className={cx(
        "flex min-w-[1.5em] justify-center rounded-2xl bg-marinho px-[0.15em] py-[0.05em] font-bold leading-none tabular-nums",
        dois ? "text-[clamp(3rem,10vh,7.5rem)]" : "text-[clamp(4rem,17vh,13rem)]",
      )}
    >
      {p.placar ? numerosDoPlacar(p.placar)[lado] : "–"}
    </span>
  );
  return (
    <div className={cx("flex flex-col gap-[1vh] rounded-3xl border-4 bg-marinho-2 px-[1.5vw] py-[1.5vh]", aoVivo ? "border-pink" : "border-transparent")}>
      <p className="flex items-center justify-center gap-3 text-[clamp(0.875rem,2.2vh,1.5rem)] font-semibold text-azul-claro">
        {aoVivo && (
          <span className={cx("rounded-full px-4 py-0.5 font-bold uppercase", estado === "pausada" ? "bg-amarelo text-marinho" : "bg-pink-escuro text-white")}>
            {estado === "pausada" ? "Pausada" : "Ao vivo"}
          </span>
        )}
        <span className="truncate">{[p.rotulo, quando].filter(Boolean).join(" · ")}</span>
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[1.5vw]">
        {nome("a")}
        <span className="flex items-center gap-[0.6vw]">
          {numero("a")}
          <span aria-hidden className="text-[clamp(1.5rem,5vh,3.5rem)] font-bold text-azul-claro">
            ×
          </span>
          {numero("b")}
        </span>
        {nome("b")}
      </div>
      {p.placar && resumoDosSets(p.placar) && (
        <p className="text-center text-[clamp(1rem,3vh,2.25rem)] font-bold tabular-nums text-amarelo">{resumoDosSets(p.placar)}</p>
      )}
    </div>
  );
}

/** Aumenta ou reduz o conteúdo para caber inteiro na área, sem rolagem: serve para chave de 4 e de 32. */
function useCaber() {
  const area = useRef<HTMLDivElement>(null);
  const conteudo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = area.current;
    const c = conteudo.current;
    if (!a || !c) return;
    const ajustar = () => {
      const escala = Math.min(1.8, a.clientWidth / c.offsetWidth, a.clientHeight / c.offsetHeight);
      c.style.transform = `translate(-50%, -50%) scale(${escala})`;
    };
    const observador = new ResizeObserver(ajustar);
    observador.observe(a);
    observador.observe(c);
    ajustar();
    return () => observador.disconnect();
  });
  return { area, conteudo };
}

/**
 * Uma coluna por fase. A partir de 16 avos (8 jogos na primeira fase), a chave se divide em dois lados com a final no
 * meio: fica com metade da altura e as letras continuam legíveis.
 */
function MataMata({ fases, c }: { fases: FaseMontada[]; c: ChaveamentoAdmin }) {
  const grande = fases[0].partidas.length >= 8;
  const metade = (f: FaseMontada, lado: 0 | 1) => {
    const meio = f.partidas.length / 2;
    return { nome: f.nome, partidas: lado === 0 ? f.partidas.slice(0, meio) : f.partidas.slice(meio) };
  };
  const antes = fases.slice(0, -1);
  const colunas = grande ? [...antes.map((f) => metade(f, 0)), fases[fases.length - 1], ...antes.map((f) => metade(f, 1)).reverse()] : fases;
  return (
    <section aria-label="Mata-mata" className={cx("flex", grande ? "gap-3" : "gap-5")}>
      {colunas.map((f, i) => (
        <div key={i} className={cx("flex flex-col gap-3", grande ? "w-64" : "w-80")}>
          <h2 className="text-center text-xl font-bold uppercase tracking-wide text-azul-claro">{f.nome}</h2>
          <div className={cx("flex flex-1 flex-col justify-around", grande ? "gap-2" : "gap-3")}>
            {f.partidas.map((p) => (
              <Jogo key={p.id} p={p} c={c} compacto={grande} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function TelaoChave({ inicial, evento, children }: Props) {
  const { chave: c, semConexao, cheia } = useTelao(inicial);
  const chave = useMemo(() => {
    if (!c.estrutura) return null;
    return montarChave(c.estrutura, c.placares, Object.fromEntries(c.participantes.map((p) => [p.id, p.nome])));
  }, [c]);
  const { area, conteudo } = useCaber();

  const todas = chave
    ? [...chave.grupos.flatMap((g) => g.rodadas.flatMap((r) => r.partidas)), ...chave.mataMata.flatMap((f) => f.partidas)]
    : [];
  const aoVivo = todas.filter((p) => p.situacao === "em_andamento");
  const destaques = (aoVivo.length ? aoVivo : (chave?.proximas ?? [])).slice(0, DESTAQUES);
  const noSorteio = c.participantes.filter((p) => p.situacao === "NO_SORTEIO");

  return (
    <main id="conteudo" className={cx("flex h-dvh flex-col gap-[2vh] overflow-hidden bg-marinho p-[2vw] text-white", cheia && "cursor-none")}>
      <header className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[clamp(0.875rem,2.4vh,1.75rem)] font-semibold text-azul-claro">
            {[evento, c.modalidade, c.estrutura && ROTULO_FORMATO_CHAVEAMENTO[c.estrutura.formato]].filter(Boolean).join(" · ")}
          </span>
          <h1 className="truncate text-[clamp(1.5rem,5.5vh,4rem)] font-bold leading-tight">{c.categoria}</h1>
        </div>
        {chave?.campeao && (
          <p className="flex min-w-0 items-center gap-3 rounded-2xl bg-amarelo px-6 py-2 text-[clamp(1.125rem,4vh,3rem)] font-bold text-marinho">
            <Icone nome="trofeu" tamanho={40} /> <span className="truncate">Campeão: {chave.campeao.nome}</span>
          </p>
        )}
        <div className="hidden shrink-0 rounded-2xl bg-white px-4 py-2 sm:block">{children}</div>
      </header>

      {destaques.length > 0 && (
        <section aria-labelledby="telao-destaques" className="flex flex-col gap-[1vh]">
          <h2 id="telao-destaques" className="flex items-center gap-3 text-[clamp(1rem,3vh,2.25rem)] font-bold uppercase tracking-wide">
            {aoVivo.length > 0 && <span aria-hidden className="size-[0.6em] rounded-full bg-pink motion-safe:animate-pulse" />}
            {aoVivo.length ? "Agora" : "Próximas partidas"}
          </h2>
          <div className={cx("grid gap-[1.2vw]", destaques.length > 1 && "lg:grid-cols-2", destaques.length > 2 && "xl:grid-cols-4")}>
            {destaques.map((p) =>
              destaques.length <= 2 ? <Placar key={p.id} p={p} c={c} dois={destaques.length === 2} /> : <Jogo key={p.id} p={p} c={c} grande />,
            )}
          </div>
        </section>
      )}

      {c.prova && <TelaoProva prova={c.prova} nomes={Object.fromEntries(c.participantes.map((p) => [p.id, p.nome]))} />}

      <div ref={area} className={cx("relative min-h-0 flex-1", c.prova && "hidden")}>
        <div ref={conteudo} className="absolute left-1/2 top-1/2 flex w-max origin-center items-stretch gap-8">
          {!chave ? (
            <section aria-labelledby="telao-espera" className="flex w-[70rem] flex-col gap-4">
              <h2 id="telao-espera" className="text-center text-3xl font-bold">
                Aguardando o sorteio · {noSorteio.length} participantes
              </h2>
              <ul className="grid grid-cols-4 gap-3 text-xl">
                {noSorteio.map((p) => (
                  <li key={p.id} className="truncate rounded-xl bg-marinho-2 p-3 font-semibold">
                    {p.nome}
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <>
              {chave.grupos.length > 0 && (
                <div className={cx("grid content-center gap-4", chave.grupos.length > 1 && "grid-cols-2")}>
                  {chave.grupos.map((g) => (
                    <Grupo key={g.nome} g={g} />
                  ))}
                </div>
              )}
              {chave.mataMata.length > 0 && <MataMata fases={chave.mataMata} c={c} />}
            </>
          )}
        </div>
      </div>

      {semConexao && <p className="text-center text-lg font-bold">Sem conexão: mostrando o último placar</p>}
      <BotaoTelaCheia cheia={cheia} />
    </main>
  );
}

"use client";

import { numerosDoPlacar, resumoDosSets, ROTULO_ESTADO_PARTIDA, type AoVivoEvento, type PartidaPublica } from "@festival-de-verao/shared-types";
import { useEffect, useState } from "react";
import { BotaoTelaCheia } from "@/components/admin/chaveamento/BotaoTelaCheia";
import { Icone } from "@/components/ui/Icone";
import { quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";
import { telasDoTelao, type TelaPublica } from "@/lib/placarAoVivo";
import { useTelaAcesa } from "@/lib/useTelaAcesa";
import { useAoVivo } from "../eventos/useAoVivo";

/** Quanto cada tela fica antes de passar para a próxima. */
export const RODIZIO_MS = 12_000;

/**
 * Telão sem login: o que está acontecendo no evento (ou numa modalidade), uma tela por vez, com letras grandes. Usa a
 * mesma fonte e o mesmo cache da página pública.
 */
export function TelaoPublico({
  eventoSlug,
  evento,
  inicial,
  modalidade,
  children,
}: {
  eventoSlug: string;
  evento: string;
  inicial: AoVivoEvento;
  modalidade?: string;
  /** A marca da Secretaria (montada no servidor). */
  children: React.ReactNode;
}) {
  const aoVivo = useAoVivo(eventoSlug, inicial);
  const cheia = useTelaAcesa();
  const [volta, setVolta] = useState(0);
  const telas = telasDoTelao(modalidade ? aoVivo.categorias.filter((c) => c.modalidadeSlug === modalidade) : aoVivo.categorias);
  const posicao = telas.length ? volta % telas.length : 0;
  const tela = telas[posicao];

  useEffect(() => {
    const id = window.setInterval(() => setVolta((v) => v + 1), RODIZIO_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <main id="conteudo" className={cx("flex h-dvh flex-col gap-[2vh] overflow-hidden bg-marinho p-[2vw] text-white", cheia && "cursor-none")}>
      <header className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[clamp(0.875rem,2.4vh,1.75rem)] font-semibold text-azul-claro">{[evento, tela?.c.modalidade].filter(Boolean).join(" · ")}</span>
          <h1 className="truncate text-[clamp(1.5rem,5.5vh,4rem)] font-bold leading-tight">{tela?.c.categoria ?? "Placar ao vivo"}</h1>
        </div>
        <div className="hidden shrink-0 rounded-2xl bg-white px-4 py-2 sm:block">{children}</div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {tela ? <Tela key={tela.chave} tela={tela} /> : <p className="text-center text-[clamp(1.25rem,4vh,2.5rem)]">As disputas aparecem aqui assim que o sorteio for feito.</p>}
      </div>

      {telas.length > 1 && (
        <p className="flex justify-center gap-2" aria-label={`Tela ${posicao + 1} de ${telas.length}`} role="img">
          {telas.map((t, i) => (
            <span key={t.chave} className={cx("h-2 rounded-full", i === posicao ? "w-8 bg-amarelo" : "w-2 bg-white/35")} />
          ))}
        </p>
      )}
      <BotaoTelaCheia cheia={cheia} />
    </main>
  );
}

function Faixa({ aoVivo, children }: { aoVivo?: boolean; children: React.ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-3 text-center text-[clamp(1.125rem,4vh,3rem)] font-bold uppercase tracking-wide">
      {aoVivo && <span aria-hidden className="size-[0.6em] rounded-full bg-pink motion-safe:animate-pulse" />}
      {children}
    </p>
  );
}

function Tela({ tela }: { tela: TelaPublica }) {
  const { c } = tela;
  if (tela.tipo === "partida") return <Partida p={tela.partida} />;

  const prova = c.prova;
  const bateria = tela.tipo === "bateria" ? tela.bateria : prova && !c.campeao ? prova.baterias.find((b) => b.id === prova.daVez) : undefined;
  if (bateria) {
    const aoVivo = bateria.estado === "em_andamento";
    return (
      <div className="flex flex-col gap-[2vh]">
        <Faixa aoVivo={aoVivo}>{[aoVivo ? "Agora" : "A seguir", bateria.rotulo, quandoOnde(bateria)].filter(Boolean).join(" · ")}</Faixa>
        <Linhas linhas={bateria.linhas} />
      </div>
    );
  }
  if (prova && c.campeao) {
    return (
      <div className="flex flex-col gap-[2vh]">
        <Faixa>Classificação final</Faixa>
        <Linhas linhas={prova.podio.map((x) => ({ participanteId: x.nome, nome: x.nome, posicao: x.posicao, marca: "", avanca: false }))} />
      </div>
    );
  }
  if (c.campeao) {
    return (
      <div className="flex flex-col items-center gap-[3vh] rounded-3xl bg-amarelo px-[3vw] py-[6vh] text-center text-marinho">
        <Icone nome="trofeu" tamanho={96} />
        <span className="text-[clamp(1.25rem,4vh,3rem)] font-bold uppercase">Campeão</span>
        <span className="text-[clamp(2rem,11vh,8rem)] font-bold leading-tight">{c.campeao}</span>
      </div>
    );
  }
  if (c.proximas.length === 0) {
    return (
      <Faixa>
        {c.encerradas} de {c.total} {c.total === 1 ? "partida encerrada" : "partidas encerradas"}
      </Faixa>
    );
  }
  return (
    <div className="flex flex-col gap-[2vh]">
      <Faixa>Próximos jogos</Faixa>
      <ul className="flex flex-col gap-[1.2vh]">
        {c.proximas.slice(0, 4).map((p) => (
          <li key={p.id} className="flex flex-col gap-1 rounded-3xl bg-marinho-2 px-[2vw] py-[1.4vh] text-center">
            <span className="text-[clamp(0.875rem,2.4vh,1.75rem)] font-semibold text-azul-claro">{[p.rotulo, quandoOnde(p)].filter(Boolean).join(" · ")}</span>
            <span className="text-[clamp(1.25rem,5vh,3.5rem)] font-bold leading-tight">
              {p.a} <span className="font-normal text-white/70">×</span> {p.b}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Partida({ p }: { p: PartidaPublica }) {
  const rolando = p.estado === "em_andamento";
  const numeros = p.placar ? numerosDoPlacar(p.placar) : null;
  const nome = "min-w-0 text-center text-[clamp(1.25rem,7vh,6rem)] font-bold leading-tight [overflow-wrap:anywhere]";
  const caixa = "flex min-w-[1.5em] justify-center rounded-3xl bg-white px-[1vw] py-[1vh] text-[clamp(4rem,30vh,22rem)] font-bold leading-none tabular-nums text-marinho";
  return (
    <div className="flex flex-col gap-[3vh]">
      <Faixa aoVivo={rolando}>{[rolando ? "Ao vivo" : ROTULO_ESTADO_PARTIDA[p.estado], p.rotulo, quandoOnde(p)].filter(Boolean).join(" · ")}</Faixa>
      <div className="grid grid-cols-2 items-start gap-x-[4vw] gap-y-[2vh]">
        <div className="flex flex-col items-center gap-[2vh]">
          <span className={nome}>{p.a}</span>
          <span className={caixa}>{numeros?.a ?? 0}</span>
        </div>
        <div className="flex flex-col items-center gap-[2vh]">
          <span className={nome}>{p.b}</span>
          <span className={caixa}>{numeros?.b ?? 0}</span>
        </div>
      </div>
      {p.placar && resumoDosSets(p.placar) && <p className="text-center text-[clamp(1.25rem,5vh,3.5rem)] font-bold tabular-nums">{resumoDosSets(p.placar)}</p>}
    </div>
  );
}

function Linhas({ linhas }: { linhas: { participanteId: string; nome: string; posicao: number | null; marca: string; avanca: boolean }[] }) {
  const muitas = linhas.length > 5;
  return (
    <ol className="flex flex-col gap-[1vh]">
      {linhas.slice(0, 10).map((l) => (
        <li
          key={l.participanteId}
          className={cx(
            "flex items-center gap-[2vw] rounded-3xl border-4 bg-marinho-2 px-[2vw] font-bold leading-tight",
            muitas ? "py-[0.4vh] text-[clamp(1rem,3.6vh,2.75rem)]" : "py-[1.6vh] text-[clamp(1.5rem,6vh,4.5rem)]",
            l.posicao === 1 ? "border-amarelo text-amarelo" : l.avanca ? "border-verde-escuro" : "border-transparent",
          )}
        >
          <span className="w-[2.2em] shrink-0 tabular-nums">{l.posicao ? `${l.posicao}º` : "–"}</span>
          <span className="min-w-0 flex-1 truncate">{l.nome}</span>
          {l.avanca && <span className="shrink-0 text-[0.45em] uppercase tracking-wider">Passa</span>}
          <span className="shrink-0 tabular-nums">{l.marca}</span>
        </li>
      ))}
    </ol>
  );
}

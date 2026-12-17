"use client";

import { estadoAtual, montarChave, partidasDaChave, type ChaveamentoAdmin, type EstadoPartida } from "@festival-de-verao/shared-types";
import { useEffect, useMemo, useState } from "react";
import { conferirPartidaChave } from "@/app/admin/(painel)/acoes-chaveamento";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";

/** O aviso em tempo real atualiza na hora; esta consulta cobre quando ele cai. */
const CONFERIR_MS = 5_000;

const SELO: Record<EstadoPartida, { texto: string; classe: string }> = {
  programada: { texto: "A seguir", classe: "bg-white text-marinho" },
  em_andamento: { texto: "Ao vivo", classe: "bg-pink-escuro text-white" },
  pausada: { texto: "Jogo pausado", classe: "bg-amarelo text-marinho" },
  finalizada: { texto: "Fim de jogo", classe: "bg-white text-marinho" },
  em_revisao: { texto: "Em revisão", classe: "bg-laranja text-marinho" },
};

interface Props {
  inicial: ChaveamentoAdmin;
  partidaId: string;
  evento: string;
  /** A marca da Secretaria (montada no servidor). */
  children: React.ReactNode;
}

export function TelaoPartida({ inicial, partidaId, evento, children }: Props) {
  const [c, setC] = useState(inicial);
  const [semConexao, setSemConexao] = useState(false);
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    let parado = false;
    let conferindo = false;
    async function conferir() {
      if (conferindo || document.visibilityState !== "visible") return;
      conferindo = true;
      const nova = await conferirPartidaChave(inicial.categoriaId, partidaId, false).catch(() => null);
      conferindo = false;
      if (parado) return;
      // Sem resposta, o último placar continua na tela.
      setSemConexao(!nova);
      if (nova) setC(nova);
    }
    const id = window.setInterval(conferir, CONFERIR_MS);
    const avisos = typeof EventSource === "undefined" ? null : new EventSource(`/ao-vivo/${encodeURIComponent(inicial.eventoSlug)}/avisos`);
    if (avisos) avisos.onmessage = () => void conferir();
    return () => {
      parado = true;
      window.clearInterval(id);
      avisos?.close();
    };
  }, [inicial.categoriaId, inicial.eventoSlug, partidaId]);

  // A TV não pode apagar no meio do jogo.
  useEffect(() => {
    let trava: WakeLockSentinel | null = null;
    const pedir = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then(
        (t) => (trava = t),
        () => undefined,
      );
    };
    const aoMudar = () => setCheia(!!document.fullscreenElement);
    pedir();
    document.addEventListener("visibilitychange", pedir);
    document.addEventListener("fullscreenchange", aoMudar);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      document.removeEventListener("fullscreenchange", aoMudar);
      void trava?.release().catch(() => undefined);
    };
  }, []);

  const p = useMemo(() => {
    if (!c.estrutura) return undefined;
    const nomes = Object.fromEntries(c.participantes.map((x) => [x.id, x.nome]));
    return partidasDaChave(montarChave(c.estrutura, c.placares, nomes)).find((x) => x.id === partidaId);
  }, [c, partidaId]);

  if (!p) {
    return (
      <main id="conteudo" className="flex min-h-dvh items-center justify-center bg-marinho p-8 text-center text-3xl font-bold text-white">
        Esta partida não existe mais.
      </main>
    );
  }

  const estado = estadoAtual(c.registros?.[partidaId]?.estado, p.placar);
  const agenda = c.agenda[partidaId];
  const placar = estado === "programada" ? null : p.placar;
  const penaltis = placar?.penaltis;
  const encerrada = estado === "finalizada" || estado === "em_revisao";
  const vencedor = !encerrada || !placar ? null : placar.a !== placar.b ? (placar.a > placar.b ? "a" : "b") : placar.desempate;
  const selo = SELO[estado];

  const lado = (qual: "a" | "b") => (
    <section
      aria-label={p[qual].nome}
      className={cx(
        "flex min-h-0 min-w-0 flex-col items-center justify-between gap-[1vh] rounded-3xl border-t-[1.2vh] bg-marinho-2 px-[1.5vw] py-[2vh]",
        vencedor === qual ? "border-amarelo" : qual === "a" ? "border-ciano" : "border-pink",
      )}
    >
      <h2 className="line-clamp-2 w-full text-center text-[clamp(1.25rem,min(4.2vw,7vh),5.5rem)] font-bold leading-tight [overflow-wrap:anywhere]">
        {p[qual].nome}
      </h2>
      <p
        aria-label={`Placar de ${p[qual].nome}`}
        aria-live="polite"
        className={cx(
          "flex flex-1 items-center justify-center text-[clamp(6rem,min(24vw,46vh),34rem)] font-bold leading-none tabular-nums",
          vencedor === qual && "text-amarelo",
          vencedor && vencedor !== qual && "opacity-60",
        )}
      >
        {placar ? placar[qual] : "–"}
      </p>
      <p className="flex min-h-[1.5em] items-center gap-2 text-[clamp(1rem,3vh,2.25rem)] font-bold uppercase tracking-widest text-amarelo">
        {vencedor === qual && (
          <>
            <Icone nome="trofeu" tamanho={32} /> Vencedor
          </>
        )}
      </p>
    </section>
  );

  return (
    <main id="conteudo" className={cx("flex h-dvh flex-col gap-[2vh] overflow-hidden bg-marinho p-[2vw] text-white", cheia && "cursor-none")}>
      <h1 className="sr-only">
        Telão: {p.a.nome} contra {p.b.nome}
      </h1>
      <header className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[clamp(0.875rem,2.4vh,1.75rem)] font-semibold text-azul-claro">{evento}</span>
          <span className="truncate text-[clamp(1.125rem,4vh,3rem)] font-bold leading-tight">
            {c.modalidade} · {c.categoria}
          </span>
        </div>
        <div className="hidden shrink-0 rounded-2xl bg-white px-4 py-2 sm:block">{children}</div>
      </header>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        <p role="status" className={cx("flex items-center gap-3 rounded-full px-6 py-1 text-[clamp(1rem,3.5vh,2.5rem)] font-bold uppercase tracking-wide", selo.classe)}>
          {estado === "em_andamento" && <span aria-hidden className="size-[0.6em] rounded-full bg-white motion-safe:animate-pulse" />}
          {selo.texto}
        </p>
        <p className="text-[clamp(1rem,3vh,2.25rem)] font-semibold text-azul-claro">
          {[p.rotulo, agenda?.quadra, estado === "programada" ? agenda?.horario : null].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-[2vw]">
        {lado("a")}
        {lado("b")}
      </div>

      <p className="min-h-[1.5em] text-center text-[clamp(1rem,3.5vh,2.5rem)] font-bold">
        {penaltis ? `Desempate: ${penaltis.a} × ${penaltis.b}` : semConexao ? "Sem conexão: mostrando o último placar" : ""}
      </p>

      {!cheia && (
        <button
          type="button"
          onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
          className="fixed bottom-3 right-3 z-10 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-5 font-semibold text-marinho shadow-lg hover:bg-azul-claro"
        >
          <Icone nome="olho" tamanho={18} /> Tela cheia
        </button>
      )}
    </main>
  );
}

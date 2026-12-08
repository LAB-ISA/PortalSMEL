"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { ParallaxInicio } from "@/components/site/inicio/ParallaxInicio";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Evento } from "@/lib/tipos";

/** O que cada lâmina precisa do evento. A foto pode vir trocada (a da home, no primeiro). */
export type LaminaDestaque = Pick<Evento, "slug" | "nome" | "edicao" | "resumo" | "periodo" | "local" | "situacao"> & {
  imagem?: string;
  /** Enquadramento da foto (classes object-*). */
  enquadramento?: string;
  logo?: string | null;
};

/** Tempo de cada evento na tela. */
const TEMPO_MS = 30_000;

/**
 * Topo da home: um evento por vez, trocando a cada 30 segundos com um esmaecer suave.
 * Para sozinho com o mouse em cima, com o foco do teclado dentro, com a aba escondida e pelo botão de pausa;
 * com "reduzir movimento" no sistema não troca sozinho e a troca é imediata. Com um evento só, fica parado e sem controles.
 * O tempo corre numa animação CSS (a barrinha do botão ativo): quando ela termina, passa para o próximo.
 */
export function CarrosselDestaque({ laminas, temProvas }: { laminas: LaminaDestaque[]; temProvas: boolean }) {
  const [atual, setAtual] = useState(0);
  const [pausadoPeloUsuario, setPausadoPeloUsuario] = useState(false);
  const [mouseDentro, setMouseDentro] = useState(false);
  const [focoDentro, setFocoDentro] = useState(false);
  const [abaEscondida, setAbaEscondida] = useState(false);
  const [menosMovimento, setMenosMovimento] = useState(false);
  const [anuncio, setAnuncio] = useState("");
  const toque = useRef<number | null>(null);

  const varias = laminas.length > 1;
  const automatico = varias && !menosMovimento;
  const parado = pausadoPeloUsuario || mouseDentro || focoDentro || abaEscondida;

  useEffect(() => {
    const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setMenosMovimento(consulta.matches);
    const visibilidade = () => setAbaEscondida(document.hidden);
    aplicar();
    visibilidade();
    consulta.addEventListener("change", aplicar);
    document.addEventListener("visibilitychange", visibilidade);
    return () => {
      consulta.removeEventListener("change", aplicar);
      document.removeEventListener("visibilitychange", visibilidade);
    };
  }, []);

  function ir(i: number, pelaPessoa: boolean) {
    const destino = (i + laminas.length) % laminas.length;
    setAtual(destino);
    // Só avisa o leitor de tela quando a pessoa troca; a troca automática fica em silêncio.
    setAnuncio(pelaPessoa ? `Evento ${destino + 1} de ${laminas.length}: ${laminas[destino].nome} ${laminas[destino].edicao}` : "");
  }

  return (
    <ParallaxInicio
      className="hero-inicio relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-marinho text-white"
      rotulo={varias ? undefined : "titulo-destaque"}
      aria-label={varias ? "Eventos em destaque" : undefined}
      aria-roledescription={varias ? "carrossel" : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setMouseDentro(true)}
      onPointerLeave={() => setMouseDentro(false)}
      onFocus={() => setFocoDentro(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoDentro(false);
      }}
      onTouchStart={(e) => {
        toque.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (toque.current === null || !varias) return;
        const dx = e.changedTouches[0].clientX - toque.current;
        toque.current = null;
        if (Math.abs(dx) > 50) ir(atual + (dx < 0 ? 1 : -1), true);
      }}
    >
      {laminas.map((l, i) =>
        l.imagem ? (
          <span
            key={l.slug}
            aria-hidden
            className={cx(
              "absolute inset-0 -z-20 transition-opacity duration-700 ease-out motion-reduce:transition-none",
              i === atual ? "opacity-100" : "opacity-0",
            )}
          >
            <span className="hero-foto absolute inset-x-0 top-0 h-[68%] md:bottom-0 md:h-auto">
              <Image
                src={l.imagem}
                alt=""
                fill
                sizes="100vw"
                priority={i === 0}
                fetchPriority={i === 0 ? "high" : "low"}
                className={cx("object-cover", l.enquadramento ?? "object-center")}
              />
            </span>
          </span>
        ) : null,
      )}
      {/* Véus: escurecem o céu atrás do cabeçalho e a base, onde fica o texto. Valem para todas as fotos. */}
      <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-marinho/75 via-transparent via-35% to-marinho/80" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-marinho/70 to-transparent" />
      {/* No celular a foto ocupa só a parte de cima e se dissolve no marinho, onde fica o texto. */}
      <span aria-hidden className="absolute inset-x-0 top-[30%] -z-10 h-[44%] bg-linear-to-b from-transparent to-marinho md:hidden" />
      {/* No computador o texto fica no meio da foto: um véu redondo atrás dele garante a leitura. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 hidden bg-[radial-gradient(ellipse_48%_44%_at_50%_48%,color-mix(in_srgb,var(--color-marinho)_74%,transparent),transparent)] md:block"
      />

      <div className="hero-conteudo mx-auto flex w-full max-w-5xl flex-1 flex-col justify-end px-4 pb-32 pt-32 sm:px-6 md:justify-center md:pb-44 md:pt-28">
        <div className="grid items-end md:items-center">
          {laminas.map((l, i) => {
            const ativa = i === atual;
            const aberto = l.situacao === "aberto";
            const Titulo = ativa ? "h1" : "p";
            return (
              <div
                key={l.slug}
                role={varias ? "group" : undefined}
                aria-roledescription={varias ? "slide" : undefined}
                aria-label={varias ? `${i + 1} de ${laminas.length}: ${l.nome} ${l.edicao}` : undefined}
                aria-hidden={!ativa || undefined}
                inert={!ativa}
                className={cx(
                  "col-start-1 row-start-1 flex flex-col items-center gap-4 text-center transition-opacity duration-700 ease-out motion-reduce:transition-none sm:gap-5",
                  ativa ? "opacity-100" : "pointer-events-none opacity-0",
                )}
              >
                {l.logo && (
                  <Image
                    src={l.logo}
                    alt={`Marca do ${l.nome}`}
                    width={900}
                    height={740}
                    priority={i === 0}
                    className="h-auto w-28 drop-shadow-[0_0_22px_rgb(255_255_255/0.28)] sm:w-36 lg:w-44"
                  />
                )}
                <p className="inline-flex items-center gap-2.5 rounded-full bg-marinho/85 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-white backdrop-blur-sm sm:text-sm">
                  <span className={cx("h-2 w-2 shrink-0 rounded-full", aberto ? "bg-amarelo" : "bg-white/70")} aria-hidden />
                  {aberto ? "Inscrições abertas" : l.situacao === "em_breve" ? "Em breve" : "Em destaque"}
                  <span className="hidden font-medium text-white/85 sm:inline">· Secretaria de Esporte e Lazer</span>
                </p>
                <Titulo
                  id={ativa ? "titulo-destaque" : undefined}
                  className={cx(
                    "[text-shadow:0_2px_18px_rgb(15_47_87/0.55)] font-extrabold uppercase leading-[0.98] tracking-[-0.02em]",
                    l.logo ? "text-[1.9rem] sm:text-5xl lg:text-6xl" : "text-[2.15rem] sm:text-6xl lg:text-[4.5rem]",
                  )}
                >
                  {l.nome} <span className="text-amarelo">{l.edicao}</span>
                </Titulo>
                <p className="max-w-xl text-base text-white sm:text-xl">{l.resumo}</p>
                <dl className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm sm:gap-x-10">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white">Quando</dt>
                    <dd className="font-semibold">{l.periodo}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white">Onde</dt>
                    <dd className="font-semibold">{l.local}</dd>
                  </div>
                </dl>
                <div className="mt-2 flex flex-wrap justify-center gap-3">
                  <Link
                    href={`/eventos/${l.slug}`}
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-amarelo px-5 font-bold text-marinho transition-colors duration-200 hover:bg-white sm:px-7"
                  >
                    {aberto ? "Fazer inscrição" : "Conhecer o evento"}
                    <Icone nome="seta" tamanho={18} traco={2.2} />
                  </Link>
                  <Link
                    href="/calendario"
                    className="inline-flex min-h-12 items-center rounded-full border border-white/60 bg-white/10 px-5 font-semibold text-white backdrop-blur-sm transition-colors duration-200 hover:border-white hover:bg-white/20 sm:px-7"
                  >
                    Ver calendário
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {varias && (
          <div className="mt-8 flex items-center justify-center gap-2 sm:mt-10">
            <BotaoRedondo rotulo="Evento anterior" className="hidden md:flex" onClick={() => ir(atual - 1, true)}>
              <Icone nome="seta" tamanho={18} traco={2.2} className="rotate-180" />
            </BotaoRedondo>
            <div role="group" aria-label="Escolher evento" className="flex flex-wrap items-center justify-center sm:gap-2">
              {laminas.map((l, i) => {
                const ativa = i === atual;
                return (
                  <button
                    key={l.slug}
                    type="button"
                    aria-current={ativa ? "true" : undefined}
                    onClick={() => ir(i, true)}
                    className={cx(
                      "relative flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-200 sm:px-4 sm:backdrop-blur-sm",
                      ativa
                        ? "sm:bg-white sm:text-marinho"
                        : "text-white sm:border sm:border-white/45 sm:bg-marinho/50 sm:hover:border-white sm:hover:bg-white/15",
                    )}
                  >
                    {/* No celular o botão é só uma barrinha (o nome fica para o leitor de tela); a partir de 640 px, o nome do evento. */}
                    <span className="sr-only sm:not-sr-only">{l.nome}</span>
                    <span
                      aria-hidden
                      className={cx(
                        "block h-1.5 overflow-hidden rounded-full transition-[width] duration-300 sm:absolute sm:inset-x-4 sm:bottom-1.5 sm:h-0.5",
                        ativa ? "w-12 bg-white/35 sm:w-auto sm:bg-marinho/15" : "w-6 bg-white/55 sm:hidden",
                      )}
                    >
                      {ativa &&
                        (automatico ? (
                          <span
                            key={atual}
                            className="carrossel-tempo block h-full origin-left rounded-full bg-white sm:bg-marinho"
                            style={{ animationDuration: `${TEMPO_MS}ms`, animationPlayState: parado ? "paused" : "running" }}
                            onAnimationEnd={() => ir(atual + 1, false)}
                          />
                        ) : (
                          <span className="block h-full w-full rounded-full bg-white sm:hidden" />
                        ))}
                    </span>
                  </button>
                );
              })}
            </div>
            {automatico && (
              <BotaoRedondo
                rotulo={pausadoPeloUsuario ? "Retomar a troca automática" : "Pausar a troca automática"}
                onClick={() => setPausadoPeloUsuario((p) => !p)}
              >
                <Icone nome={pausadoPeloUsuario ? "tocar" : "pausar"} tamanho={18} traco={2.2} />
              </BotaoRedondo>
            )}
            <BotaoRedondo rotulo="Próximo evento" className="hidden md:flex" onClick={() => ir(atual + 1, true)}>
              <Icone nome="seta" tamanho={18} traco={2.2} />
            </BotaoRedondo>
          </div>
        )}
        <p aria-live="polite" className="sr-only">
          {anuncio}
        </p>
      </div>

      {temProvas && (
        <a
          href="#proximas-provas"
          className="hero-seta absolute bottom-16 left-1/2 z-10 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border border-white/50 text-white transition-colors duration-200 hover:border-white hover:bg-white/15 md:bottom-24"
        >
          <span className="sr-only">Ir para as próximas provas</span>
          <Icone nome="setaBaixo" tamanho={22} traco={2.2} />
        </a>
      )}
      <OndaSaquarema />
    </ParallaxInicio>
  );
}

function BotaoRedondo({ rotulo, className, onClick, children }: { rotulo: string; className?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={rotulo}
      title={rotulo}
      className={cx(
        "flex size-11 shrink-0 items-center justify-center rounded-full border border-white/45 bg-marinho/50 text-white backdrop-blur-sm transition-colors duration-200 hover:border-white hover:bg-white/15",
        className,
      )}
    >
      {children}
    </button>
  );
}

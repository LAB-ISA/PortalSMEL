"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { ParallaxInicio } from "@/components/site/inicio/ParallaxInicio";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { SLUG_FESTIVAL } from "@/lib/portal";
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

/** Blocos da troca, nas cores do portal (catálogo de identidade visual): o último cobre a tela quando o evento troca. */
const BLOCOS = ["bg-azul", "bg-verde", "bg-amarelo", "bg-marinho"] as const;
/** Atraso entre um bloco e o seguinte. */
const ATRASO_BLOCO_MS = 70;
/** Momento da troca: o meio da animação do último bloco, quando ele cobre a tela inteira. */
const TROCA_MS = 500 + ATRASO_BLOCO_MS * (BLOCOS.length - 1);
/** Fim da animação do último bloco. */
const FIM_MS = 1000 + ATRASO_BLOCO_MS * (BLOCOS.length - 1);

/**
 * Topo da home: um evento por vez, trocando a cada 30 segundos com blocos de cor que atravessam a tela.
 * Para sozinho com o mouse em cima, com o foco do teclado dentro e com a aba escondida;
 * com "reduzir movimento" no sistema não troca sozinho e a troca é imediata, sem blocos. Com um evento só, fica parado e sem controles.
 * Com mais de um evento, uma seta de cada lado avisa que há outro evento e leva até ele (no celular, arrastar o dedo
 * também troca). Trocar pela seta recomeça os 30 segundos do evento que entrou. Sem barra de tempo e sem pontos.
 */
export function CarrosselDestaque({ laminas, temProvas }: { laminas: LaminaDestaque[]; temProvas: boolean }) {
  const [atual, setAtual] = useState(0);
  const [mouseDentro, setMouseDentro] = useState(false);
  const [focoDentro, setFocoDentro] = useState(false);
  const [abaEscondida, setAbaEscondida] = useState(false);
  const [menosMovimento, setMenosMovimento] = useState(false);
  const [transicao, setTransicao] = useState<{ chave: number; volta: boolean } | null>(null);
  const toque = useRef<number | null>(null);
  const relogios = useRef<number[]>([]);

  useEffect(() => () => relogios.current.forEach((id) => window.clearTimeout(id)), []);

  const varias = laminas.length > 1;
  const automatico = varias && !menosMovimento;
  const parado = mouseDentro || focoDentro || abaEscondida;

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

  // Cada evento fica TEMPO_MS na tela; pausar (ou voltar o mouse) recomeça a contagem do evento atual.
  useEffect(() => {
    if (!automatico || parado) return;
    const id = window.setTimeout(() => ir(atual + 1), TEMPO_MS);
    return () => window.clearTimeout(id);
  }, [automatico, parado, atual, laminas.length]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Vai para o evento i. Com movimento, os blocos cobrem a tela e o evento troca por baixo deles. */
  function ir(i: number) {
    const destino = (i + laminas.length) % laminas.length;
    if (destino === atual || transicao) return;
    if (menosMovimento) {
      setAtual(destino);
      return;
    }
    const chave = Date.now();
    setTransicao({ chave, volta: i < atual });
    relogios.current.push(
      window.setTimeout(() => setAtual(destino), TROCA_MS),
      window.setTimeout(() => setTransicao((t) => (t?.chave === chave ? null : t)), FIM_MS),
    );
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
        if (Math.abs(dx) > 50) ir(atual + (dx < 0 ? 1 : -1));
      }}
    >
      {laminas.map((l, i) =>
        l.imagem ? (
          <span
            key={l.slug}
            aria-hidden
            className={cx(
              "absolute inset-0 -z-20",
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
      <span aria-hidden className="absolute inset-x-0 top-[36%] -z-10 h-[42%] bg-linear-to-b from-transparent to-marinho md:hidden" />
      {/* No computador o texto fica no meio da foto: um véu redondo atrás dele garante a leitura. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 hidden bg-[radial-gradient(ellipse_48%_40%_at_50%_46%,color-mix(in_srgb,var(--color-marinho)_72%,transparent),transparent)] md:block"
      />

      <div className="hero-conteudo mx-auto flex w-full max-w-5xl flex-1 flex-col justify-end px-4 pb-28 pt-36 sm:px-6 md:justify-center md:pb-44 md:pt-28">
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
                  "col-start-1 row-start-1 flex flex-col items-center gap-4 text-center sm:gap-5",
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
                <p className="inline-flex items-center gap-2.5 rounded-full bg-marinho/70 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-white backdrop-blur-sm sm:text-sm">
                  <span className={cx("h-2 w-2 shrink-0 rounded-full", aberto ? "bg-amarelo" : "bg-white/70")} aria-hidden />
                  {aberto ? "Inscrições abertas" : l.situacao === "em_breve" ? "Em breve" : "Em destaque"}
                  <span className="hidden font-medium text-white/85 sm:inline">· Secretaria de Esporte e Lazer</span>
                </p>
                <Titulo
                  id={ativa ? "titulo-destaque" : undefined}
                  className={cx(
                    "[text-shadow:0_2px_18px_rgb(15_47_87/0.55)] text-[2.15rem] uppercase leading-[0.98] sm:text-6xl lg:text-[4.5rem]",
                    // O slide do Festival na letra de vitrine dele; os outros eventos na Gilroy do portal.
                    l.slug === SLUG_FESTIVAL ? fonteVitrine : "font-extrabold tracking-[-0.02em]",
                  )}
                >
                  {l.nome} <span className="text-amarelo">{l.edicao}</span>
                </Titulo>
                <p className="max-w-xl text-base text-white sm:text-xl">{l.resumo}</p>
                <dl className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm sm:gap-x-10">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Quando</dt>
                    <dd className="font-semibold">{l.periodo}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Onde</dt>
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

      </div>

      {varias &&
        ([-1, 1] as const).map((passo) => {
          const destino = laminas[(atual + passo + laminas.length) % laminas.length];
          return (
            <button
              key={passo}
              type="button"
              onClick={() => ir(atual + passo)}
              aria-label={`${passo === 1 ? "Próximo" : "Evento anterior"}: ${destino.nome} ${destino.edicao}`}
              className={cx(
                "absolute top-[30%] z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 text-white transition-colors duration-200 hover:border-white hover:bg-white/15 md:top-1/2",
                passo === 1 ? "right-3 sm:right-6" : "left-3 sm:left-6",
              )}
            >
              <Icone nome="setaBaixo" tamanho={22} traco={2.2} className={passo === 1 ? "-rotate-90" : "rotate-90"} />
            </button>
          );
        })}

      {transicao && (
        <span aria-hidden className={cx("pointer-events-none absolute inset-0 z-30 overflow-hidden", transicao.volta && "-scale-x-100")} key={transicao.chave}>
          {BLOCOS.map((cor, i) => (
            <span
              key={cor}
              className={cx("carrossel-bloco absolute inset-0", cor)}
              style={{ animationDelay: `${i * ATRASO_BLOCO_MS}ms` }}
            />
          ))}
        </span>
      )}

      {temProvas && (
        <a
          href="#proximas-provas"
          className="hero-seta absolute bottom-16 left-1/2 z-10 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border border-white/50 text-white transition-colors duration-200 hover:border-white hover:bg-white/15 md:bottom-24"
        >
          <span className="sr-only">Ir para as próximas provas</span>
          <Icone nome="setaBaixo" tamanho={22} traco={2.2} />
        </a>
      )}
      {/* A onda fica acima dos blocos da troca: eles passam só pela foto, nunca pela divisão. */}
      <OndaSaquarema className="z-40" />
    </ParallaxInicio>
  );
}

import Image from "next/image";
import Link from "next/link";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { ParallaxInicio } from "@/components/site/inicio/ParallaxInicio";
import { Icone } from "@/components/ui/Icone";
import { hrefModalidade, nomesMeses } from "@/lib/portal";
import type { Evento } from "@/lib/tipos";

/** Dia e mês abreviado a partir de "AAAA-MM-DD", sem Date (sem fuso). */
function diaMes(iso: string) {
  const [, mes, dia] = iso.split("-");
  return { dia: String(Number(dia)), mes: nomesMeses[Number(mes) - 1].slice(0, 3) };
}

/**
 * Destaque da home: a foto ocupa a tela inteira, o cabeçalho fica transparente por cima (ver Cabecalho) e,
 * na rolagem, a foto anda mais devagar que o texto (parallax pelas variáveis do ParallaxInicio, regras no globals.css).
 * Logo abaixo, a faixa das próximas provas. É a peça marcante do portal; o resto da página fica sóbrio.
 */
export function DestaqueEvento({ evento, foto }: { evento: Evento; foto?: string }) {
  const provas = [...evento.modalidades].sort((a, b) => a.dataISO.localeCompare(b.dataISO)).slice(0, 5);
  const aberto = evento.situacao === "aberto";
  const imagem = foto ?? evento.imagem;

  return (
    <>
      <ParallaxInicio
        rotulo="titulo-destaque"
        className="hero-inicio relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-marinho text-white"
      >
        {imagem && (
          <span aria-hidden className="hero-foto absolute inset-x-0 top-0 -z-20 h-[68%] md:bottom-0 md:h-auto">
            <Image src={imagem} alt="" fill sizes="100vw" priority className="object-cover object-[27%_center] md:object-[50%_22%]" />
          </span>
        )}
        {/* Véus: escurecem o céu atrás do cabeçalho e a base, onde fica o texto; a igreja e o pôr do sol ficam livres no meio. */}
        <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-marinho/75 via-transparent via-35% to-marinho/80" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-marinho/70 to-transparent" />
        {/* No celular a foto ocupa só a parte de cima (a igreja fica inteira) e se dissolve no marinho, onde fica o texto. */}
        <span aria-hidden className="absolute inset-x-0 top-[36%] -z-10 h-[42%] bg-linear-to-b from-transparent to-marinho md:hidden" />
        {/* No computador o texto fica no meio da foto: um véu redondo atrás dele garante a leitura sobre a igreja iluminada. */}
        <span
          aria-hidden
          className="absolute inset-0 -z-10 hidden bg-[radial-gradient(ellipse_48%_40%_at_50%_46%,color-mix(in_srgb,var(--color-marinho)_72%,transparent),transparent)] md:block"
        />

        <div className="hero-conteudo mx-auto flex w-full max-w-5xl flex-1 flex-col justify-end px-4 pb-28 pt-36 sm:px-6 md:justify-center md:pb-44 md:pt-28">
          <div className="flex flex-col items-center gap-4 text-center sm:gap-5">
            <p className="inline-flex items-center gap-2.5 rounded-full bg-marinho/70 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-white backdrop-blur-sm sm:text-sm">
              <span className="h-2 w-2 shrink-0 rounded-full bg-amarelo" aria-hidden />
              {aberto ? "Inscrições abertas" : "Em destaque"}
              <span className="hidden font-medium text-white/85 sm:inline">· Secretaria de Esporte e Lazer</span>
            </p>
            <h1 id="titulo-destaque" className="[text-shadow:0_2px_18px_rgb(15_47_87/0.55)] text-[2.15rem] font-extrabold uppercase leading-[0.98] tracking-[-0.02em] sm:text-6xl lg:text-[4.5rem]">
              {evento.nome} <span className="text-amarelo">{evento.edicao}</span>
            </h1>
            <p className="max-w-xl text-base text-white sm:text-xl">{evento.resumo}</p>
            <dl className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm sm:gap-x-10">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Quando</dt>
                <dd className="font-semibold">{evento.periodo}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Onde</dt>
                <dd className="font-semibold">{evento.local}</dd>
              </div>
            </dl>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Link
                href={`/eventos/${evento.slug}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-amarelo px-5 font-bold sm:px-7 text-marinho transition-colors duration-200 hover:bg-white"
              >
                {aberto ? "Fazer inscrição" : "Conhecer o evento"}
                <Icone nome="seta" tamanho={18} traco={2.2} />
              </Link>
              <Link
                href="/calendario"
                className="inline-flex min-h-12 items-center rounded-full border border-white/60 bg-white/10 px-5 sm:px-7 font-semibold text-white backdrop-blur-sm transition-colors duration-200 hover:border-white hover:bg-white/20"
              >
                Ver calendário
              </Link>
            </div>
          </div>
        </div>

        {provas.length > 0 && (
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

      {provas.length > 0 && (
        <section id="proximas-provas" aria-labelledby="titulo-provas" className="scroll-mt-16 border-b border-linha bg-white lg:scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 sm:px-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="titulo-provas" className="text-3xl font-bold text-marinho">
                Próximas provas
              </h2>
              <Link
                href={`/eventos/${evento.slug}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-azul underline-offset-4 hover:underline"
              >
                Todas as provas do {evento.nome}
              </Link>
            </div>
            <ol className="grid gap-px overflow-hidden rounded-md border border-linha bg-linha sm:grid-cols-2 lg:grid-cols-5">
              {provas.map((m) => {
                const { dia, mes } = diaMes(m.dataISO);
                return (
                  <li key={m.slug} className="bg-white sm:last:odd:col-span-2 lg:last:odd:col-span-1">
                    <Link
                      href={hrefModalidade(m)}
                      className="group grid h-full grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-nevoa lg:grid-cols-[3.5rem_1fr]"
                    >
                      <span className="flex flex-col items-center rounded-sm bg-marinho py-1 leading-none text-white">
                        <span className="font-placar text-2xl font-bold tabular-nums">{dia}</span>
                        <span className="text-xs font-semibold">{mes}</span>
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-placar text-xl font-semibold leading-tight text-marinho">{m.nome}</span>
                        <span className="truncate text-sm text-tinta-3">{m.local}</span>
                      </span>
                      <Icone nome="seta" tamanho={16} className="text-tinta-3 transition-colors group-hover:text-azul lg:hidden" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
    </>
  );
}

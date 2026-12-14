import Image from "next/image";
import Link from "next/link";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
import { Icone } from "@/components/ui/Icone";
import type { Modalidade } from "@/lib/tipos";
import { fotoModalidade } from "@/lib/visualModalidade";
import { SLUG_FESTIVAL } from "@/lib/portal";

/**
 * Topo das páginas internas do Festival de Verão (modalidade e inscrição), no padrão dos topos do portal:
 * a foto da modalidade atrás de um véu roxo do Festival e a onda na divisória (onda de trás no rosa do Festival).
 * Sem foto, fica o roxo com as ondas do Festival e o ícone da modalidade grande, apagado, à direita.
 *
 * Tudo numa coluna, alinhado à esquerda com o conteúdo de baixo: o caminho de volta numa linha
 * (botão "Festival de Verão" e, na inscrição, o nome da modalidade), depois o que vier em `children`, o título e o resumo.
 */
export function TopoFestival({
  modalidade,
  voltas = [],
  titulo,
  subtitulo,
  children,
}: {
  /** Modalidade da página: dá a foto do fundo. */
  modalidade: Pick<Modalidade, "slug" | "icone" | "pictograma"> & Partial<Pick<Modalidade, "imagem">>;
  /** Links depois do botão do Festival, como a modalidade na página de inscrição. */
  voltas?: { href: string; rotulo: string }[];
  titulo: string;
  subtitulo?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const foto = fotoModalidade(modalidade);

  return (
    <section className="relative isolate corte-onda bg-roxo text-white">
      {foto ? (
        <>
          <Image src={foto.src} alt="" fill sizes="100vw" priority style={{ objectPosition: foto.posicao }} className="-z-20 object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-roxo/95 via-roxo/85 to-roxo/65 lg:via-roxo/75 lg:to-roxo/30" />
        </>
      ) : (
        <>
          <Image src="/marca/ondas.png" alt="" fill sizes="100vw" priority className="-z-20 object-cover object-bottom opacity-30 mix-blend-soft-light" />
          <span aria-hidden className="absolute -right-10 top-1/2 -z-10 hidden -translate-y-1/2 text-white/15 md:block">
            <PictogramaModalidade modalidade={modalidade} tamanho={340} />
          </span>
        </>
      )}
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 pb-24 pt-6 sm:px-6 sm:pb-32 sm:pt-10">
        <nav aria-label="Voltar" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-bold">
          <Link
            href={`/eventos/${SLUG_FESTIVAL}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-4 ring-1 ring-white/40 backdrop-blur-sm transition-colors hover:bg-white hover:text-roxo"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-white text-roxo">
              <Icone nome="seta" tamanho={16} traco={2.2} className="rotate-180" />
            </span>
            Festival de Verão
          </Link>
          {voltas.map((v) => (
            <span key={v.href} className="flex items-center gap-3">
              <Icone nome="seta" tamanho={14} className="text-white/70" />
              <Link href={v.href} className="underline decoration-white/50 underline-offset-4 hover:decoration-white">
                {v.rotulo}
              </Link>
            </span>
          ))}
        </nav>
        {children}
        <h1 className={`${fonteVitrine} text-5xl leading-[1.02] [text-shadow:0_2px_14px_rgb(60_8_72/0.45)] sm:text-6xl`}>{titulo}</h1>
        {subtitulo && <div className="max-w-xl text-base text-white sm:text-lg">{subtitulo}</div>}
      </div>
      <OndaSaquarema corFundo="fa2a65" />
    </section>
  );
}

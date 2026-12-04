import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";

/**
 * Topo das páginas internas do Festival de Verão (modalidade e inscrição), no visual da página do Festival:
 * fundo rosa claro, ondas desfocadas embaixo, título em Lilita e o logo do Festival. Usar dentro de `.tema-festival`.
 */
export function TopoFestival({
  trilha,
  titulo,
  subtitulo,
  children,
}: {
  trilha: { href: string; rotulo: string }[];
  titulo: string;
  subtitulo?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-pink-claro">
      <div className="pointer-events-none absolute -inset-x-6 -bottom-10 -z-10" aria-hidden>
        <Image src="/marca/ondas.png" alt="" width={1600} height={554} sizes="100vw" className="block h-auto w-full opacity-60 blur-[6px]" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-8 md:grid-cols-[1fr_auto] md:items-center">
        <div className="hero-entra flex flex-col items-start gap-4">
          <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm text-tinta-2">
            {trilha.map((t) => (
              <span key={t.href} className="flex items-center gap-1">
                <Link href={t.href} className="hover:text-tinta hover:underline">
                  {t.rotulo}
                </Link>
                <Icone nome="seta" tamanho={13} />
              </span>
            ))}
            <span aria-current="page" className="font-semibold text-tinta">
              {titulo}
            </span>
          </nav>
          {children}
          <h1 className="titulo text-5xl leading-[1.02] text-roxo sm:text-6xl">{titulo}</h1>
          {subtitulo && <div className="max-w-2xl text-base text-tinta-2 sm:text-lg">{subtitulo}</div>}
        </div>
        <Link href="/eventos/festival-de-verao-2027" aria-label="Página do Festival de Verão" className="hidden md:block">
          <span className="relative flex items-center justify-center">
            <span aria-hidden className="absolute size-48 rounded-full bg-white/60 lg:size-56" />
            <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="relative h-auto w-48 lg:w-56" />
          </span>
        </Link>
      </div>
    </section>
  );
}

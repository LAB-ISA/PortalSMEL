import Link from "next/link";
import { Icone } from "./Icone";

/** Faixa de título das páginas internas do site do participante. */
export function TopoPagina({
  titulo,
  subtitulo,
  trilha,
  children,
}: {
  titulo: string;
  subtitulo?: React.ReactNode;
  trilha?: { href: string; rotulo: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b-2 border-tinta bg-roxo text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:px-6 sm:py-10">
        {trilha && (
          <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm font-semibold text-white/85">
            {trilha.map((t) => (
              <span key={t.href} className="flex items-center gap-1">
                <Link href={t.href} className="hover:underline">
                  {t.rotulo}
                </Link>
                <Icone nome="seta" tamanho={14} />
              </span>
            ))}
            <span aria-current="page" className="text-white">
              {titulo}
            </span>
          </nav>
        )}
        <h1 className="titulo text-4xl leading-tight sm:text-5xl">{titulo}</h1>
        {subtitulo && <div className="max-w-2xl text-base text-white/90">{subtitulo}</div>}
        {children}
      </div>
    </section>
  );
}

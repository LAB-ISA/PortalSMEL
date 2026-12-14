import Image from "next/image";
import Link from "next/link";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { FotoDeFundo } from "./Foto";
import { Icone } from "./Icone";
import { LinhasQuadra } from "./LinhasQuadra";

/** Fio com as cores do brasão da Prefeitura (azul, verde e amarelo), que fecha as faixas em marinho. */
export function FioBrasao() {
  return (
    <div aria-hidden className="flex h-1">
      <span className="flex-[3] bg-azul" />
      <span className="flex-[2] bg-verde" />
      <span className="flex-1 bg-amarelo" />
    </div>
  );
}

/** Faixa de título das páginas internas do portal (identidade da Prefeitura). */
export function TopoPagina({
  titulo,
  subtitulo,
  trilha,
  imagem,
  onda = false,
  children,
}: {
  titulo: string;
  subtitulo?: React.ReactNode;
  trilha?: { href: string; rotulo: string }[];
  /** Foto de fundo opcional (atrás do marinho). */
  imagem?: string;
  /** Fecha a faixa com a onda de transição (a mesma da home) no lugar do fio tricolor. */
  onda?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className={`relative isolate bg-marinho text-white ${onda ? "corte-onda" : "overflow-hidden"}`}>
      {imagem && onda ? (
        <>
          {/* Com a onda, a foto aparece mais (véu mais leve), como no topo da home. */}
          <Image src={imagem} alt="" fill sizes="100vw" priority className="-z-20 object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-marinho/90 via-marinho/60 to-marinho/25" />
        </>
      ) : imagem ? (
        <FotoDeFundo src={imagem} priority />
      ) : (
        <LinhasQuadra className="absolute -right-32 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 text-white/[0.07] sm:right-0" />
      )}
      <div className={`mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-6 sm:px-6 ${onda ? "pb-20 sm:pb-28 sm:pt-12" : imagem ? "pb-10 sm:pb-20 sm:pt-12" : "pb-10 sm:pb-12 sm:pt-8"}`}>
        {trilha && (
          <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm text-white/70">
            {trilha.map((t) => (
              <span key={t.href} className="flex items-center gap-1">
                <Link href={t.href} className="-my-3 inline-block py-3 hover:text-white hover:underline">
                  {t.rotulo}
                </Link>
                <Icone nome="seta" tamanho={13} />
              </span>
            ))}
            <span aria-current="page" className="font-semibold text-white">
              {titulo}
            </span>
          </nav>
        )}
        <h1 className="mt-2 max-w-4xl text-5xl font-bold leading-[0.95] sm:text-6xl">{titulo}</h1>
        {subtitulo && <div className={`max-w-2xl text-base sm:text-lg ${onda ? "text-white" : "text-white/80"}`}>{subtitulo}</div>}
        {children}
      </div>
      {onda ? <OndaSaquarema /> : <FioBrasao />}
    </section>
  );
}

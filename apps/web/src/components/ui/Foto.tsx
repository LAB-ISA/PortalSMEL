import Image from "next/image";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { NomeIcone } from "@/lib/tipos";

/**
 * Foto que preenche a caixa (corte central). A caixa define o tamanho. Sem foto, mostra a capa padrão:
 * degradê nas cores da Prefeitura com o ícone do tipo de conteúdo (projeto, notícia, evento).
 */
export function Foto({
  src,
  alt = "",
  sizes,
  priority = false,
  icone = "sol",
  className,
}: {
  src?: string;
  alt?: string;
  sizes: string;
  priority?: boolean;
  /** Ícone da capa padrão, quando não há foto. */
  icone?: NomeIcone;
  className?: string;
}) {
  return (
    <span className={cx("relative block overflow-hidden bg-nevoa", className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <span data-capa-padrao aria-hidden className="absolute inset-0 flex items-center justify-center bg-linear-135 from-azul to-verde-escuro text-white/85">
          <Icone nome={icone} tamanho={48} traco={1.5} className="size-[min(48px,40%)]" />
        </span>
      )}
    </span>
  );
}

/** Foto de fundo de faixa em marinho: a foto fica atrás e o marinho escurece o lado do texto. */
export function FotoDeFundo({ src, priority = false }: { src?: string; priority?: boolean }) {
  if (!src) return null;
  return (
    <>
      <Image src={src} alt="" fill sizes="100vw" priority={priority} className="-z-20 object-cover" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-marinho via-marinho/90 to-marinho/40" />
    </>
  );
}

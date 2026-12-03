import Image from "next/image";
import { cx } from "@/lib/estilos";

/** Foto que preenche a caixa (corte central). A caixa define o tamanho; sem foto, fica a cor de fundo. */
export function Foto({
  src,
  alt = "",
  sizes,
  priority = false,
  className,
}: {
  src?: string;
  alt?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <span className={cx("relative block overflow-hidden bg-nevoa", className)}>
      {src && <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />}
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

import Image from "next/image";
import { cx } from "@/lib/estilos";

/** Marca da Secretaria de Esporte e Lazer no painel (logo oficial em marinho, para fundos claros). */
export function MarcaSecretaria({ complemento, grande = false }: { complemento?: string; grande?: boolean }) {
  return (
    <span className="flex flex-col items-start gap-1.5">
      <Image
        src="/marca/secretaria-esporte-lazer.png"
        alt="Secretaria Municipal de Esporte e Lazer de Saquarema"
        width={1704}
        height={428}
        className={cx("w-auto", grande ? "h-14 lg:h-16" : "h-10")}
      />
      {complemento && <span className="text-xs font-semibold text-azul">{complemento}</span>}
    </span>
  );
}

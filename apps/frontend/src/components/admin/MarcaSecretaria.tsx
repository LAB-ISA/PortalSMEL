import Image from "next/image";
import { cx } from "@/lib/estilos";

/**
 * Marca da Secretaria de Esporte e Lazer no painel. Por enquanto usa o brasão da Prefeitura com o nome da
 * Secretaria; quando o logo da Secretaria chegar, basta trocar aqui.
 */
export function MarcaSecretaria({ complemento, grande = false }: { complemento?: string; grande?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <Image
        src="/marca/prefeitura-saquarema.png"
        alt="Prefeitura de Saquarema"
        width={1000}
        height={338}
        className={cx("w-auto", grande ? "h-12 lg:h-16" : "h-8")}
      />
      <span className={cx("w-px shrink-0 bg-linha", grande ? "h-12 lg:h-16" : "h-8")} aria-hidden />
      <span className="flex flex-col leading-tight">
        <span className={cx("font-semibold uppercase tracking-wider text-tinta-3", grande ? "text-xs" : "text-[0.65rem]")}>Secretaria de</span>
        <span className={cx("font-bold text-azul-escuro", grande ? "text-xl lg:text-2xl" : "text-base")}>Esporte e Lazer</span>
        {complemento && <span className="text-xs font-semibold text-azul">{complemento}</span>}
      </span>
    </span>
  );
}

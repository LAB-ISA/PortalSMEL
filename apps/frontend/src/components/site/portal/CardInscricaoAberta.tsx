import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { ItemInscricaoAberta } from "@/lib/portal";

export function CardInscricaoAberta({ item }: { item: ItemInscricaoAberta }) {
  const lotado = item.vagasRestantes === 0;

  return (
    <Link
      href={item.href}
      className="flex h-full flex-col gap-3 rounded-2xl border border-linha bg-white p-5 transition-shadow hover:shadow-[0_10px_30px_rgba(31,79,134,0.14)]"
    >
      <span
        className={cx(
          "self-start rounded-full px-2.5 py-1 text-xs font-bold",
          item.tipo === "evento" ? "bg-azul-claro text-azul-escuro" : "bg-verde-claro text-verde-escuro",
        )}
      >
        {item.tipo === "evento" ? "Evento" : "Projeto"}
      </span>
      <span className="text-lg font-bold leading-snug text-tinta">{item.titulo}</span>
      <span className="text-sm text-tinta-2">{item.subtitulo}</span>
      <span className={cx("mt-auto flex items-center gap-1.5 text-sm font-semibold", lotado ? "text-laranja-escuro" : "text-verde-escuro")}>
        <Icone nome={lotado ? "fila" : "pessoas"} tamanho={16} />
        {lotado ? "Vagas esgotadas · lista de espera" : `${item.vagasRestantes} vagas livres`}
      </span>
    </Link>
  );
}

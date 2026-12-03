import Link from "next/link";
import { cx } from "@/lib/estilos";
import type { ItemInscricaoAberta } from "@/lib/portal";

/** Linha do quadro de inscrições abertas: o que é, para quem, quantas vagas sobram e o botão. */
export function CardInscricaoAberta({ item }: { item: ItemInscricaoAberta }) {
  const lotado = item.vagasRestantes === 0;

  return (
    <Link
      href={item.href}
      className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 px-5 py-5 transition-colors hover:bg-nevoa sm:grid-cols-[7rem_1fr_9rem_auto]"
    >
      <span
        className={cx(
          "col-span-2 self-start justify-self-start rounded-sm px-2 py-0.5 text-xs font-bold sm:col-span-1 sm:self-center",
          item.tipo === "evento" ? "bg-azul-claro text-azul-escuro" : "bg-verde-claro text-verde-escuro",
        )}
      >
        {item.tipo === "evento" ? "Evento" : "Projeto"}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-placar text-2xl font-semibold leading-tight text-marinho">{item.titulo}</span>
        <span className="text-sm text-tinta-3">{item.subtitulo}</span>
      </span>
      <span className={cx("hidden flex-col leading-tight sm:flex", lotado ? "text-laranja-escuro" : "text-verde-escuro")}>
        {lotado ? (
          <span className="text-sm font-semibold">Lista de espera</span>
        ) : (
          <>
            <span className="font-placar text-3xl font-bold tabular-nums">{item.vagasRestantes}</span>
            <span className="text-xs text-tinta-3">vagas livres</span>
          </>
        )}
      </span>
      <span className="inline-flex min-h-10 items-center rounded-md border border-marinho/20 px-4 text-sm font-semibold text-marinho transition-colors group-hover:border-marinho group-hover:bg-marinho group-hover:text-white">
        {lotado ? "Entrar na fila" : "Inscrever-se"}
      </span>
    </Link>
  );
}

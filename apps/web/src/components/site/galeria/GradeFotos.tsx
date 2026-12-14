"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FotoGaleria } from "@festival-de-verao/shared-types";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";

/**
 * Grade de miniaturas; cada uma abre a foto grande num <dialog> em tela cheia (setas, teclado, Esc fecha).
 * As fotos já chegam em WebP no tamanho certo (640 px e 1920 px), por isso sem o otimizador do Next.
 */
export function GradeFotos({ fotos, className }: { fotos: FotoGaleria[]; className?: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  const foto = aberta === null ? null : fotos[aberta];

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberta !== null && !el.open) el.showModal();
    if (aberta === null && el.open) el.close();
  }, [aberta]);

  const ir = (passo: number) => setAberta((i) => (i === null ? i : (i + passo + fotos.length) % fotos.length));

  return (
    <>
      <ul className={cx("grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4", className)}>
        {fotos.map((f, i) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setAberta(i)}
              className="relative block aspect-square w-full overflow-hidden rounded-xl bg-nevoa focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              <Image src={f.miniatura} alt={f.alt} fill unoptimized sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogo}
        aria-label="Foto ampliada"
        onClose={() => setAberta(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") ir(1);
          if (e.key === "ArrowLeft") ir(-1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-tinta/95 p-0 text-white backdrop:bg-tinta/80"
      >
        {foto && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-semibold" aria-live="polite">
                {aberta! + 1} de {fotos.length}
              </p>
              <button
                type="button"
                onClick={() => setAberta(null)}
                aria-label="Fechar foto"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              >
                <Icone nome="fechar" tamanho={22} />
              </button>
            </div>
            <div className="relative min-h-0 flex-1">
              <Image src={foto.url} alt={foto.alt} fill unoptimized sizes="100vw" className="object-contain" />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <button
                type="button"
                onClick={() => ir(-1)}
                aria-label="Foto anterior"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              >
                <Icone nome="seta" tamanho={22} className="rotate-180" />
              </button>
              <p className="min-w-0 flex-1 text-center text-sm">
                {foto.legenda ?? foto.modalidadeNome ?? ""}
              </p>
              <button
                type="button"
                onClick={() => ir(1)}
                aria-label="Próxima foto"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              >
                <Icone nome="seta" tamanho={22} />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

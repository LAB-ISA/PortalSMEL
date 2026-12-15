import Link from "next/link";
import type { FotoGaleria } from "@festival-de-verao/shared-types";
import { amostra } from "@/lib/galeria";
import { GradeFotos } from "./GradeFotos";

/** Fotos de uma modalidade na página de resultados: até 4 e o link para todas as dela. */
export function FaixaFotos({ eventoSlug, modalidadeSlug, modalidadeNome, fotos }: {
  eventoSlug: string;
  modalidadeSlug: string;
  modalidadeNome: string;
  fotos: FotoGaleria[];
}) {
  if (fotos.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-placar text-2xl font-bold text-marinho">Fotos de {modalidadeNome}</h3>
      <GradeFotos fotos={amostra(fotos, 4)} />
      <Link
        href={`/eventos/${eventoSlug}/fotos?modalidade=${encodeURIComponent(modalidadeSlug)}`}
        className="inline-flex min-h-11 items-center self-start font-semibold text-azul hover:underline"
      >
        Ver todas as fotos de {modalidadeNome}
      </Link>
    </div>
  );
}

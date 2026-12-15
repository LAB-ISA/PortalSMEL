import Link from "next/link";
import { connection } from "next/server";
import { Icone } from "@/components/ui/Icone";
import { buscarGaleria } from "@/lib/api/conteudo";
import { cx } from "@/lib/estilos";
import { amostra, semFalha, temMaisFotos } from "@/lib/galeria";
import { GradeFotos } from "./GradeFotos";

const LIMITE_NA_PAGINA = 12;

/**
 * Seção "Fotos" da página do evento: até 12 fotos, o link para todas e o álbum completo. Sem fotos e sem álbum, não
 * aparece. Busca os próprios dados (fica num <Suspense> na página, como o placar ao vivo).
 */
export async function SecaoFotos({ eventoSlug, tema }: { eventoSlug: string; tema?: "festival" }) {
  await connection();
  const galeria = await semFalha(buscarGaleria(eventoSlug));
  if (!galeria || (galeria.fotos.length === 0 && !galeria.albumUrl)) return null;
  const festival = tema === "festival";

  return (
    <section id="fotos" aria-labelledby="titulo-fotos" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6">
      <div className={cx("mb-6 flex flex-wrap items-end justify-between gap-3", !festival && "border-b-2 border-marinho pb-2")}>
        <h2 id="titulo-fotos" className={festival ? "titulo text-3xl text-roxo sm:text-4xl" : "text-4xl font-bold text-marinho"}>
          Fotos
        </h2>
        {galeria.albumUrl && (
          <a
            href={galeria.albumUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-azul hover:underline"
          >
            <Icone nome="camera" tamanho={18} /> Álbum completo <span className="sr-only">(abre em outra aba)</span>
          </a>
        )}
      </div>
      {galeria.fotos.length > 0 && <GradeFotos fotos={amostra(galeria.fotos, LIMITE_NA_PAGINA)} />}
      {temMaisFotos(galeria.fotos.length, LIMITE_NA_PAGINA) && (
        <Link href={`/eventos/${eventoSlug}/fotos`} className="mt-6 inline-flex min-h-11 items-center gap-2 font-semibold text-azul hover:underline">
          Ver todas as {galeria.fotos.length} fotos <Icone nome="seta" tamanho={18} />
        </Link>
      )}
    </section>
  );
}

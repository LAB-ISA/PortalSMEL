import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { formatarData } from "@/lib/portal";
import { urlInstagram } from "@/lib/redes";
import type { Evento, Noticia } from "@/lib/tipos";
import { CompartilharResultado } from "./CompartilharResultado";

/**
 * Fecho da página de resultados: compartilhar o resultado e as notícias do evento. O Instagram da Secretaria só
 * aparece quando a organização cadastra o perfil no painel (/admin/redes).
 */
export function AcompanheEvento({
  evento,
  noticias,
  textoCompartilhar,
  instagram,
}: {
  evento: Evento;
  noticias: Noticia[];
  textoCompartilhar: string;
  /** Perfil da Secretaria (sem @), ou null quando não está cadastrado. */
  instagram: string | null;
}) {

  return (
    <section aria-labelledby="titulo-acompanhe" className="flex flex-col gap-6">
      <div className="border-b-2 border-marinho pb-2">
        <h2 id="titulo-acompanhe" className="text-4xl font-bold text-marinho">
          Acompanhe o evento
        </h2>
      </div>

      {instagram && (
        <a
          href={urlInstagram(instagram)}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-4 rounded-md bg-marinho px-5 py-4 text-white transition-colors hover:bg-azul-escuro"
        >
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-tr from-[#f9b233] via-[#e1306c] to-[#833ab4]">
            <Icone nome="instagram" tamanho={22} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold">Siga @{instagram} no Instagram</span>
            <span className="text-sm text-white/80">Fotos, vídeos e os bastidores dos eventos.</span>
          </span>
          <span className="sr-only">(abre em nova aba)</span>
          <Icone nome="seta" tamanho={18} className="ml-auto shrink-0" />
        </a>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <article className="flex flex-col gap-3 rounded-md border border-linha bg-white p-6">
          <h3 className="font-placar text-2xl font-bold text-marinho">Compartilhe o resultado</h3>
          <p className="text-sm text-tinta-2">Mande para a equipe, a família e a torcida.</p>
          <CompartilharResultado titulo={`Resultados · ${evento.nome} ${evento.edicao}`} texto={textoCompartilhar} />
        </article>

        {noticias.length > 0 && (
          <article className="flex flex-col gap-3 rounded-md border border-linha bg-white p-6">
            <h3 className="font-placar text-2xl font-bold text-marinho">Notícias do evento</h3>
            <ul className="divide-y divide-linha">
              {noticias.slice(0, 3).map((n) => (
                <li key={n.slug}>
                  <Link href={`/noticias/${n.slug}`} className="group flex items-start justify-between gap-3 py-3">
                    <span className="flex flex-col">
                      <span className="font-semibold text-tinta group-hover:text-azul group-hover:underline">{n.titulo}</span>
                      <span className="text-sm text-tinta-3">{formatarData(n.dataISO)}</span>
                    </span>
                    <Icone nome="seta" tamanho={16} className="mt-1 shrink-0 text-tinta-3 group-hover:text-azul" />
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </section>
  );
}

import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { formatarData } from "@/lib/portal";
import { instagramSecretaria } from "@/lib/redes";
import type { Evento, Noticia } from "@/lib/tipos";
import { CompartilharResultado } from "./CompartilharResultado";

/**
 * Fecho da página de resultados: Instagram da Secretaria (com as fotos do evento), compartilhar o resultado
 * e as notícias do evento. Fica sóbrio, no padrão do portal; a cor forte é só o cartão do Instagram.
 */
export function AcompanheEvento({ evento, noticias, textoCompartilhar }: { evento: Evento; noticias: Noticia[]; textoCompartilhar: string }) {
  const fotos = [evento.imagem, ...noticias.map((n) => n.imagem)].filter((f): f is string => Boolean(f)).slice(0, 3);
  const perfil = instagramSecretaria.usuario ?? "Instagram da Secretaria";

  return (
    <section aria-labelledby="titulo-acompanhe" className="flex flex-col gap-6">
      <div className="border-b-2 border-marinho pb-2">
        <h2 id="titulo-acompanhe" className="text-4xl font-bold text-marinho">
          Acompanhe o evento
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <article className="relative isolate flex flex-col gap-5 overflow-hidden rounded-md bg-marinho p-6 text-white sm:p-8">
          <span aria-hidden className="absolute -right-20 -top-20 -z-10 h-64 w-64 rounded-full bg-azul/40 blur-3xl" />
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-tr from-[#f9b233] via-[#e1306c] to-[#833ab4] text-white"
            >
              <Icone nome="instagram" tamanho={24} />
            </span>
            <div className="flex flex-col">
              <h3 className="font-placar text-2xl font-bold leading-tight">{perfil}</h3>
              <p className="text-sm text-white/80">Fotos, vídeos e os bastidores da premiação.</p>
            </div>
          </div>

          {fotos.length > 0 && (
            <ul className={cx("grid gap-2", fotos.length === 1 ? "grid-cols-1" : fotos.length === 2 ? "grid-cols-2" : "grid-cols-3")} aria-label="Fotos do evento">
              {fotos.map((src, i) => (
                <li key={src}>
                  <Foto src={src} alt={`Foto ${i + 1} de ${evento.nome}`} sizes="(min-width: 1024px) 320px, 50vw" className={cx("rounded-md", fotos.length === 3 ? "aspect-square" : "aspect-[4/3]")} />
                </li>
              ))}
            </ul>
          )}

          <a
            href={instagramSecretaria.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-white px-6 font-semibold text-marinho transition-colors duration-200 hover:bg-amarelo"
          >
            Seguir no Instagram
            <span className="sr-only">(abre em nova aba)</span>
            <Icone nome="seta" tamanho={18} traco={2.2} />
          </a>
        </article>

        <div className="flex flex-col gap-6">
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
      </div>
    </section>
  );
}

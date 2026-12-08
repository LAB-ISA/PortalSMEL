import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { formatarData, nomesMeses } from "@/lib/portal";
import type { Noticia } from "@/lib/tipos";

function diaMes(iso: string) {
  const [, mes, dia] = iso.split("-");
  return { dia: String(Number(dia)), mes: nomesMeses[Number(mes) - 1].slice(0, 3) };
}

/** Notícias com a data em bloco, como num quadro de avisos; a primeira vem como manchete. */
export function ListaNoticias({ noticias }: { noticias: Noticia[] }) {
  if (noticias.length === 0) {
    return <p className="rounded-md bg-white p-5 text-sm text-tinta-2">Nenhuma notícia publicada ainda.</p>;
  }

  const [manchete, ...demais] = noticias;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/noticias/${manchete.slug}`}
        className="group grid overflow-hidden rounded-2xl border border-marinho/5 bg-white shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] focus-visible:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0 md:grid-cols-[1.1fr_1fr]"
      >
        <Foto src={manchete.imagem ?? undefined} icone="documento" sizes="(min-width: 768px) 420px, 100vw" className="aspect-[16/10] md:aspect-auto md:h-full" />
        <span className="flex flex-col gap-3 p-6">
          <span className="text-sm font-semibold text-verde-escuro">{formatarData(manchete.dataISO)}</span>
          <span className="font-placar text-3xl font-bold leading-tight text-marinho group-hover:underline sm:text-4xl">{manchete.titulo}</span>
          <span className="text-tinta-2">{manchete.resumo}</span>
        </span>
      </Link>
      {demais.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {demais.map((n) => {
            const { dia, mes } = diaMes(n.dataISO);
            return (
              <li key={n.slug}>
                <Link href={`/noticias/${n.slug}`} className="group grid grid-cols-[3.25rem_1fr] items-start gap-4 py-4 sm:grid-cols-[3.25rem_1fr_7.5rem]">
                  <span className="flex flex-col items-center rounded-sm border border-marinho/15 bg-white py-1 leading-none text-marinho">
                    <span className="font-placar text-2xl font-bold tabular-nums">{dia}</span>
                    <span className="text-xs">{mes}</span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold text-marinho group-hover:underline">{n.titulo}</span>
                    <span className="text-sm text-tinta-3">{n.resumo}</span>
                  </span>
                  <Foto src={n.imagem ?? undefined} icone="documento" sizes="120px" className="hidden aspect-[4/3] rounded-sm sm:block" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

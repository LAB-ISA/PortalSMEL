import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { formatarDataCurta } from "@/lib/portal";
import type { Noticia } from "@/lib/tipos";

/** Lista de notícias no estilo do site da Prefeitura: data em destaque e título. */
export function ListaNoticias({ noticias }: { noticias: Noticia[] }) {
  if (noticias.length === 0) {
    return <p className="rounded-2xl bg-areia p-5 text-sm text-tinta-2">Nenhuma notícia publicada ainda.</p>;
  }

  return (
    <ul className="flex flex-col overflow-hidden rounded-2xl border border-linha bg-white">
      {noticias.map((n) => (
        <li key={n.slug} className="border-b border-linha last:border-b-0">
          <Link href={`/noticias/${n.slug}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-azul-claro/50">
            <span className="flex items-center gap-1.5 text-sm font-bold text-verde-escuro">
              <Icone nome="calendario" tamanho={15} /> {formatarDataCurta(n.dataISO)}
            </span>
            <span className="font-semibold text-tinta">{n.titulo}</span>
            <span className="text-sm text-tinta-3">{n.resumo}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

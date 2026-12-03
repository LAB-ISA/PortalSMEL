import Link from "next/link";
import { AtalhosPortal } from "@/components/site/portal/AtalhosPortal";
import { CardInscricaoAberta } from "@/components/site/portal/CardInscricaoAberta";
import { DestaqueEvento } from "@/components/site/portal/DestaqueEvento";
import { ListaNoticias } from "@/components/site/portal/ListaNoticias";
import { Icone } from "@/components/ui/Icone";
import { eventos, noticias, projetos } from "@/lib/dados";
import { eventoEmDestaque, inscricoesAbertas, noticiasRecentes } from "@/lib/portal";

/** Home do portal (formato misto): destaque, inscrições abertas, notícias e atalhos. */
export default function Inicio() {
  const destaque = eventoEmDestaque(eventos);
  const abertas = inscricoesAbertas(eventos, projetos);
  const recentes = noticiasRecentes(noticias, 5);

  return (
    <>
      {destaque && <DestaqueEvento evento={destaque} />}

      <section aria-labelledby="titulo-abertas" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <h2 id="titulo-abertas" className="text-2xl font-bold text-azul-escuro sm:text-3xl">
            Inscrições abertas
          </h2>
          <Link href="/eventos" className="inline-flex min-h-11 items-center gap-1 font-bold text-azul hover:underline">
            Todos os eventos <Icone nome="seta" tamanho={18} />
          </Link>
        </div>
        {abertas.length === 0 ? (
          <p className="rounded-2xl bg-areia p-5 text-sm text-tinta-2">Nenhuma inscrição aberta no momento. Veja o calendário para os próximos eventos.</p>
        ) : (
          // Rolagem lateral no celular; grade a partir do tablet.
          <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {abertas.map((item) => (
              <li key={`${item.tipo}-${item.slug}`} className="w-64 shrink-0 snap-start sm:w-auto">
                <CardInscricaoAberta item={item} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 sm:px-6 lg:grid-cols-[1fr_320px]">
        <section aria-labelledby="titulo-noticias" className="order-2 flex flex-col gap-4 lg:order-1">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="titulo-noticias" className="text-2xl font-bold text-azul-escuro sm:text-3xl">
              Notícias
            </h2>
            <Link href="/noticias" className="inline-flex min-h-11 items-center gap-1 font-bold text-azul hover:underline">
              Ver todas <Icone nome="seta" tamanho={18} />
            </Link>
          </div>
          <ListaNoticias noticias={recentes} />
        </section>
        <aside className="order-1 lg:order-2">
          <AtalhosPortal />
        </aside>
      </div>
    </>
  );
}

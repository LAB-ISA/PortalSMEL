import Link from "next/link";
import { AtalhosPortal } from "@/components/site/portal/AtalhosPortal";
import { CardInscricaoAberta } from "@/components/site/portal/CardInscricaoAberta";
import { DestaqueEvento } from "@/components/site/portal/DestaqueEvento";
import { ListaNoticias } from "@/components/site/portal/ListaNoticias";
import { connection } from "next/server";
import { ListaVazia } from "@/components/ui/ListaVazia";
import { buscarEventos, buscarNoticias, buscarProjetos } from "@/lib/api/conteudo";
import { eventosDoCarrossel, inscricoesAbertas, noticiasRecentes } from "@/lib/portal";

/** Cabeça de seção: título em letra de placar e, à direita, o link para ver tudo. */
function CabecaSecao({ id, titulo, href, rotuloLink }: { id: string; titulo: string; href: string; rotuloLink: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
      <h2 id={id} className="text-4xl font-bold text-marinho">
        {titulo}
      </h2>
      <Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-azul underline-offset-4 hover:underline">
        {rotuloLink}
      </Link>
    </div>
  );
}

/** Foto do topo da home: Igreja de Nossa Senhora de Nazareth vista de Itaúna, ao pôr do sol (acervo da Prefeitura, guardado no Obsidian). */
const fotoInicio = "/fotos/inicio-igreja-itauna.webp";

/** Home do portal (formato misto): destaque, inscrições abertas, notícias e serviços. */
export default async function Inicio() {
  await connection();
  const [eventos, projetos, noticias] = await Promise.all([buscarEventos(), buscarProjetos(), buscarNoticias()]);
  const carrossel = eventosDoCarrossel(eventos);
  const abertas = inscricoesAbertas(eventos, projetos);
  const recentes = noticiasRecentes(noticias, 5);

  return (
    <>
      {carrossel.length > 0 && <DestaqueEvento eventos={carrossel} foto={fotoInicio} />}

      <section aria-labelledby="titulo-abertas" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <CabecaSecao id="titulo-abertas" titulo="Inscrições abertas" href="/eventos" rotuloLink="Todos os eventos" />
        {abertas.length === 0 ? (
          <p className="rounded-md bg-nevoa p-5 text-sm text-tinta-2">
            Nenhuma inscrição aberta agora. Veja no calendário quando abrem as próximas.
          </p>
        ) : (
          <ul className="divide-y divide-linha border-b border-linha">
            {abertas.map((item) => (
              <li key={`${item.tipo}-${item.slug}`}>
                <CardInscricaoAberta item={item} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="bg-nevoa">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_320px]">
          <section aria-labelledby="titulo-noticias">
            <CabecaSecao id="titulo-noticias" titulo="Notícias" href="/noticias" rotuloLink="Todas as notícias" />
            {recentes.length === 0 ? <ListaVazia titulo="Nenhuma notícia publicada ainda." /> : <ListaNoticias noticias={recentes} />}
          </section>
          <aside aria-labelledby="titulo-servicos">
            <div className="mb-5 border-b-2 border-marinho pb-2">
              <h2 id="titulo-servicos" className="text-4xl font-bold text-marinho">
                Serviços
              </h2>
            </div>
            <AtalhosPortal />
          </aside>
        </div>
      </div>
    </>
  );
}

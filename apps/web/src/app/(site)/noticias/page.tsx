import type { Metadata } from "next";
import { BuscaNoticias } from "@/components/site/portal/BuscaNoticias";
import { connection } from "next/server";
import { ListaVazia } from "@/components/ui/ListaVazia";
import { TopoPagina } from "@/components/ui/Topo";
import { fotoDaPagina } from "@/lib/api/capa";
import { buscarNoticias } from "@/lib/api/conteudo";
import { noticiasRecentes } from "@/lib/portal";

export const metadata: Metadata = { title: "Notícias" };

export default async function PaginaNoticias() {
  await connection();
  const [noticias, foto] = await Promise.all([buscarNoticias(), fotoDaPagina("noticias")]);
  return (
    <>
      <TopoPagina
        titulo="Notícias"
        subtitulo="Novidades e avisos da Secretaria de Esporte e Lazer."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem={foto}
        onda
      />
      <section aria-labelledby="titulo-noticias" className="mx-auto max-w-3xl px-4 pb-16 pt-4 sm:px-6">
        <h2 id="titulo-noticias" className="mb-8 border-b-2 border-marinho pb-3 text-3xl font-bold text-marinho">
          Todas as notícias
        </h2>
        {noticias.length === 0 ? (
          <ListaVazia titulo="Nenhuma notícia publicada ainda." />
        ) : (
          <BuscaNoticias noticias={noticiasRecentes(noticias, noticias.length)} />
        )}
      </section>
    </>
  );
}

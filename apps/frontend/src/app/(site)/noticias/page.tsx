import type { Metadata } from "next";
import { BuscaNoticias } from "@/components/site/portal/BuscaNoticias";
import { TopoPagina } from "@/components/ui/Topo";
import { noticias } from "@/lib/dados";
import { noticiasRecentes } from "@/lib/portal";

export const metadata: Metadata = { title: "Notícias" };

export default function PaginaNoticias() {
  return (
    <>
      <TopoPagina titulo="Notícias" subtitulo="Novidades e avisos da Secretaria de Esporte e Lazer." trilha={[{ href: "/", rotulo: "Início" }]} />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <BuscaNoticias noticias={noticiasRecentes(noticias, noticias.length)} />
      </div>
    </>
  );
}

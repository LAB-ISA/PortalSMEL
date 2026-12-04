import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { GestaoFotos, type ItemFoto } from "@/components/admin/GestaoFotos";
import { eventos, noticias, projetos } from "@/lib/dados";

export const metadata: Metadata = { title: "Fotos do site" };

export default function PaginaFotos() {
  const itens: ItemFoto[] = [
    ...eventos.map((e) => ({ id: `evento-${e.slug}`, tipo: "Evento" as const, nome: e.nome, imagem: e.imagem, href: `/eventos/${e.slug}` })),
    ...projetos.map((p) => ({ id: `projeto-${p.slug}`, tipo: "Projeto" as const, nome: p.nome, imagem: p.imagem, href: `/projetos/${p.slug}` })),
    ...noticias.map((n) => ({ id: `noticia-${n.slug}`, tipo: "Notícia" as const, nome: n.titulo, imagem: n.imagem, href: `/noticias/${n.slug}` })),
  ];

  return (
    <>
      <CabecalhoAdmin titulo="Fotos do site" descricao="Troque as fotos de capa dos eventos, projetos e notícias. Use fotos com autorização de uso de imagem." />
      <GestaoFotos itens={itens} />
    </>
  );
}

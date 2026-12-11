import { CHAVES_FOTO_CAPA, type ChaveFotoCapa } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { GestaoFotos, type ItemFoto } from "@/components/admin/GestaoFotos";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarFotosCapa } from "@/lib/api/conteudo";
import { listarEventosAdmin, listarNoticiasAdmin, listarProjetosAdmin } from "@/lib/api/painel";
import { FOTO_PADRAO } from "@/lib/fotos";

export const metadata: Metadata = { title: "Fotos do site" };

const PAGINAS: Record<ChaveFotoCapa, string> = {
  eventos: "Página de eventos",
  projetos: "Página de projetos e escolinhas",
  noticias: "Página de notícias",
  calendario: "Calendário",
  resultados: "Página de resultados",
};

export default async function PaginaFotos() {
  const { token } = await exigirAdmin();
  const [eventos, projetos, noticias, fotos] = await Promise.all([
    listarEventosAdmin(token),
    listarProjetosAdmin(token),
    listarNoticiasAdmin(token),
    buscarFotosCapa(),
  ]);

  const itens: ItemFoto[] = [
    ...eventos.map((e) => ({ id: `evento-${e.id}`, tipo: "Evento" as const, alvo: "evento" as const, alvoId: e.id, nome: `${e.nome} ${e.edicao}`, imagem: e.imagem, href: `/eventos/${e.slug}` })),
    ...projetos.map((p) => ({ id: `projeto-${p.id}`, tipo: "Projeto" as const, alvo: "projeto" as const, alvoId: p.id, nome: p.nome, imagem: p.imagem, href: `/projetos/${p.slug}` })),
    ...noticias.map((n) => ({ id: `noticia-${n.id}`, tipo: "Notícia" as const, alvo: "noticia" as const, alvoId: n.id, nome: n.titulo, imagem: n.imagem, href: `/noticias/${n.slug}` })),
    ...CHAVES_FOTO_CAPA.map((chave) => ({
      id: `pagina-${chave}`,
      tipo: "Página" as const,
      alvo: "pagina" as const,
      alvoId: chave,
      nome: PAGINAS[chave],
      imagem: fotos[chave]?.url ?? FOTO_PADRAO[chave],
      href: `/${chave}`,
      personalizada: Boolean(fotos[chave]),
    })),
  ];

  return (
    <>
      <CabecalhoAdmin
        titulo="Fotos do site"
        descricao="Troque as fotos de capa dos eventos, projetos, notícias e páginas do site. Use fotos com autorização de uso de imagem."
      />
      <GestaoFotos itens={itens} />
    </>
  );
}

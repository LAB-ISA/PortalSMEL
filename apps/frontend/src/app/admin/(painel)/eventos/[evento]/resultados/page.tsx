import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { EditorResultados, type CategoriaResultado } from "@/components/admin/resultados/EditorResultados";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { resultadosDoEvento } from "@/lib/dados";

export const metadata: Metadata = { title: "Resultados" };

export default async function PaginaEditarResultados({ params }: PageProps<"/admin/eventos/[evento]/resultados">) {
  const { evento } = await eventoDaRota(params);

  const existentes = resultadosDoEvento(evento.slug);
  const categorias: CategoriaResultado[] = evento.modalidades.flatMap((m) =>
    m.categorias.map((c) => {
      const resultado = existentes.find((r) => r.modalidadeSlug === m.slug && r.categoria === c.nome);
      return {
        modalidade: { slug: m.slug, nome: m.nome, cor: m.cor, icone: m.icone, pictograma: m.pictograma, formato: m.formato },
        categoria: c.nome,
        publicado: Boolean(resultado),
        resultado: resultado ?? { eventoSlug: evento.slug, modalidadeSlug: m.slug, categoriaId: c.id, categoria: c.nome, publicado: false, classificacao: [], grupos: null, mataMata: null },
      };
    }),
  );

  return (
    <>
      <CabecalhoAdmin titulo="Resultados" descricao="Escolha a modalidade e a categoria, lance a classificação e salve. Nas modalidades com jogos, a tabela é calculada pelos placares." />
      <EditorResultados eventoSlug={evento.slug} local={evento.local} categorias={categorias} />
    </>
  );
}

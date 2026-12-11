import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { EditorResultados, type CategoriaResultado } from "@/components/admin/resultados/EditorResultados";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { listarResultadosAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Resultados" };

export default async function PaginaEditarResultados({ params }: PageProps<"/admin/eventos/[evento]/resultados">) {
  const { evento, token } = await eventoDaRota(params);

  const existentes = await listarResultadosAdmin(token, evento.slug);
  const categorias: CategoriaResultado[] = evento.modalidades.flatMap((m) =>
    m.categorias.map((c) => {
      const resultado = existentes.find((r) => r.categoriaId === c.id);
      return {
        modalidade: { slug: m.slug, nome: m.nome, cor: m.cor, icone: m.icone, pictograma: m.pictograma, formato: m.formato },
        categoriaId: c.id,
        categoria: c.nome,
        situacao: !resultado ? ("sem" as const) : resultado.publicado ? ("publicado" as const) : ("rascunho" as const),
        resultado: resultado ?? { eventoSlug: evento.slug, modalidadeSlug: m.slug, categoriaId: c.id, categoria: c.nome, publicado: false, classificacao: [], grupos: null, mataMata: null },
      };
    }),
  );

  return (
    <>
      <CabecalhoAdmin titulo="Resultados" descricao="Escolha a modalidade e a categoria, lance a classificação e salve. Nas modalidades com jogos, a tabela é calculada pelos placares." />
      {categorias.length === 0 ? (
        <SemDados titulo="Nenhuma categoria cadastrada" texto="Cadastre as modalidades e as categorias para lançar os resultados." />
      ) : (
        <EditorResultados eventoSlug={evento.slug} local={evento.local} categorias={categorias} />
      )}
    </>
  );
}

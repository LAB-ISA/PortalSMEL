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
        modalidade: m.nome,
        categoria: c.nome,
        publicado: Boolean(resultado),
        resultado: resultado ?? { eventoSlug: evento.slug, modalidadeSlug: m.slug, categoria: c.nome, classificacao: [] },
      };
    }),
  );

  return (
    <>
      <CabecalhoAdmin titulo="Resultados" descricao="Escolha a categoria, lance os dados e salve. A tabela do site é calculada a partir dos placares." />
      <EditorResultados eventoSlug={evento.slug} local={evento.local} categorias={categorias} />
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { EditorResultados, type CategoriaResultado } from "@/components/admin/resultados/EditorResultados";
import { eventos, resultadosDoEvento } from "@/lib/dados";
import { buscarEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.map((e) => ({ evento: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/admin/resultados/[evento]">): Promise<Metadata> {
  const { evento } = await params;
  const e = buscarEvento(eventos, evento);
  return { title: `Resultados · ${e ? `${e.nome} ${e.edicao}` : ""}` };
}

export default async function PaginaEditarResultados({ params }: PageProps<"/admin/resultados/[evento]">) {
  const { evento: slug } = await params;
  const evento = buscarEvento(eventos, slug);
  if (!evento) notFound();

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
      <CabecalhoAdmin titulo={`Resultados: ${evento.nome} ${evento.edicao}`} descricao="Escolha a categoria, lance os dados e salve. A tabela do site é calculada a partir dos placares." />
      <EditorResultados eventoSlug={evento.slug} local={evento.local} categorias={categorias} />
    </>
  );
}

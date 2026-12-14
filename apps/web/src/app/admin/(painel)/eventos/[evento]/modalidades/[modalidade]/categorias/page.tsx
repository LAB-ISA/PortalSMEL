import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorCategorias } from "@/components/admin/EditorCategorias";
import { PerfilModalidade } from "@/components/admin/PerfilModalidade";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { buscarModalidadeDoEvento } from "@/lib/portal";

type Props = PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]/categorias">;

async function carregar(params: Props["params"]) {
  const { modalidade } = await params;
  const area = await eventoDaRota(params);
  const m = buscarModalidadeDoEvento(area.evento, modalidade);
  if (!m) notFound();
  return { ...area, m };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { m } = await carregar(params);
  return { title: `Categorias e vagas · ${m.nome}` };
}

/** Aba "Categorias e vagas" do perfil da modalidade: vagas de cada categoria, criação e remoção. */
export default async function PaginaCategoriasDaModalidade({ params }: Props) {
  const { m, base } = await carregar(params);
  return (
    <>
      <PerfilModalidade
        m={m}
        base={base}
        aba="categorias"
        descricao="Defina o limite de vagas de cada categoria. Quando lota, a inscrição vira lista de espera automaticamente."
      />
      <EditorCategorias key={m.slug} modalidade={m} />
    </>
  );
}

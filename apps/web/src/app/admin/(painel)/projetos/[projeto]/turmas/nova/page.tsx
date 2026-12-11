import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioTurma } from "@/components/admin/FormularioTurma";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarProjetoAdmin, listarTiposDocumento } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Nova turma" };

/** Cria uma turma no projeto. Ao salvar, volta para a página do projeto. */
export default async function PaginaNovaTurma({ params }: PageProps<"/admin/projetos/[projeto]/turmas/nova">) {
  const { projeto: slug } = await params;
  const { token } = await exigirAdmin();
  const [projeto, tipos] = await Promise.all([buscarProjetoAdmin(token, slug), listarTiposDocumento()]);
  if (!projeto) notFound();

  return (
    <>
      <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1.5 text-sm text-tinta-2">
        <Link href={`/admin/projetos/${projeto.slug}`} className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul hover:underline">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> {projeto.nome}
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <span aria-current="page" className="font-semibold text-tinta">
          Nova turma
        </span>
      </nav>
      <CabecalhoAdmin rotuloAcima={projeto.nome} titulo="Nova turma" descricao="A turma aparece no site assim que for criada; desmarque “Aceitando matrículas” para preparar antes de abrir." />
      <FormularioTurma projetoSlug={projeto.slug} tipos={tipos} />
    </>
  );
}

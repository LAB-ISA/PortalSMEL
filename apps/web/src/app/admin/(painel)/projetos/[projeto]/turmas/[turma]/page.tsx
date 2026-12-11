import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioTurma } from "@/components/admin/FormularioTurma";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarProjetoAdmin, listarTiposDocumento } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Editar turma" };

/** Edita uma turma: dados do site, vagas (a fila anda se aumentar) e documentos pedidos. */
export default async function PaginaEditarTurma({ params }: PageProps<"/admin/projetos/[projeto]/turmas/[turma]">) {
  const { projeto: slug, turma: turmaId } = await params;
  const { token } = await exigirAdmin();
  const [projeto, tipos] = await Promise.all([buscarProjetoAdmin(token, slug), listarTiposDocumento()]);
  const turma = projeto?.turmas.find((t) => t.id === turmaId);
  if (!projeto || !turma) notFound();
  return (
    <>
      <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1.5 text-sm text-tinta-2">
        <Link href={`/admin/projetos/${projeto.slug}`} className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul hover:underline">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> {projeto.nome}
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <span aria-current="page" className="font-semibold text-tinta">
          {turma.nome}
        </span>
      </nav>
      <CabecalhoAdmin
        rotuloAcima={projeto.nome}
        titulo={`Editar ${turma.nome}`}
        descricao={`${turma.inscritos} de ${turma.vagas} vagas ocupadas${turma.listaEspera ? ` e ${turma.listaEspera} na lista de espera` : ""}.`}
      />
      <FormularioTurma projetoSlug={projeto.slug} turma={turma} tipos={tipos} />
    </>
  );
}

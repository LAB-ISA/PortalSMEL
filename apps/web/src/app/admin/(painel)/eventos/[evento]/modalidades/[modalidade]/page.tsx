import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioGestorModalidade } from "@/components/admin/FormularioGestorModalidade";
import { FormularioModalidade } from "@/components/admin/FormularioModalidade";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { listarGestores, listarModalidadesAdmin, listarTiposDocumento } from "@/lib/api/painel";
import { buscarModalidadeDoEvento } from "@/lib/portal";

async function carregar(params: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">["params"]) {
  const { modalidade } = await params;
  const area = await eventoDaRota(params);
  const m = buscarModalidadeDoEvento(area.evento, modalidade);
  if (!m) notFound();
  return { ...area, m };
}

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">): Promise<Metadata> {
  const { m } = await carregar(params);
  return { title: `Editar ${m.nome}` };
}

export default async function PaginaEditarModalidade({ params }: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">) {
  const { evento, m, base, token } = await carregar(params);
  const { admin: quem } = await exigirAdmin();
  const ehAdmin = quem.role === "ADMIN";
  const [tipos, doPainel, gestores] = await Promise.all([
    listarTiposDocumento(),
    listarModalidadesAdmin(token, evento.slug),
    ehAdmin ? listarGestores(token) : Promise.resolve([]),
  ]);
  const admin = doPainel.find((x) => x.id === m.id);
  const coordenadorId = admin?.coordenadorId ?? null;
  return (
    <>
      <Link href={`${base}/modalidades`} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Modalidades
      </Link>
      <CabecalhoAdmin titulo={`Editar ${m.nome}`} descricao={m.responsavel ? `Coordenação: ${m.responsavel}.` : undefined} />
      <FormularioModalidade inicial={m} admin={admin} base={base} tipos={tipos} eventoId={evento.id} eventoSlug={evento.slug} />
      {ehAdmin && (
        <FormularioGestorModalidade
          modalidadeId={m.id}
          atual={coordenadorId}
          gestores={gestores.filter((g) => g.ativo || g.id === coordenadorId).map(({ id, nome, ativo }) => ({ id, nome, ativo }))}
        />
      )}
    </>
  );
}

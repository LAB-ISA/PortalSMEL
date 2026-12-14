import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioGestorModalidade } from "@/components/admin/FormularioGestorModalidade";
import { FormularioModalidade } from "@/components/admin/FormularioModalidade";
import { FotoCapa } from "@/components/admin/GestaoFotos";
import { PerfilModalidade } from "@/components/admin/PerfilModalidade";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarGestores, listarModalidadesAdmin, listarTiposDocumento } from "@/lib/api/painel";
import { buscarModalidadeDoEvento, hrefModalidade } from "@/lib/portal";
import { fotoModalidade } from "@/lib/visualModalidade";

async function carregar(params: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">["params"]) {
  const { modalidade } = await params;
  const area = await eventoDaRota(params);
  const m = buscarModalidadeDoEvento(area.evento, modalidade);
  if (!m) notFound();
  return { ...area, m };
}

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]/modalidades/[modalidade]">): Promise<Metadata> {
  const { m } = await carregar(params);
  return { title: `${m.nome} · Dados e foto` };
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
      <PerfilModalidade m={m} base={base} aba="dados" descricao={m.responsavel ? `Coordenação: ${m.responsavel}.` : undefined} />
      <FotoCapa
        item={{
          id: `modalidade-${m.id}`,
          tipo: "Modalidade",
          alvo: "modalidade",
          alvoId: m.id,
          nome: m.nome,
          // Sem foto enviada pelo painel, mostra a padrão (a do código), que é a que o site exibe.
          imagem: fotoModalidade(m)?.src ?? null,
          href: hrefModalidade(m),
          personalizada: Boolean(m.imagem),
        }}
      />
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

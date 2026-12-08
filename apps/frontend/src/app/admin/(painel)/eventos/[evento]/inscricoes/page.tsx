import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { TabelaInscricoes } from "@/components/admin/TabelaInscricoes";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { provasDoEvento } from "@/lib/admin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Inscrições" };

export default async function PaginaAdminInscricoes({ params }: PageProps<"/admin/eventos/[evento]/inscricoes">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const inscricoes = await listarInscricoesPainel(token, evento.slug, { incluirCanceladas: true });

  return (
    <>
      <CabecalhoAdmin titulo="Inscrições" descricao="Busque, filtre e acompanhe cada inscrição. Abra uma linha para registrar presença ou cancelar." />
      {inscricoes.length ? (
        <TabelaInscricoes
          inscricoes={inscricoes}
          provas={provasDoEvento(evento)}
          modalidades={evento.modalidades.map((m) => ({ slug: m.slug, nome: m.nome }))}
        />
      ) : (
        <SemDados titulo="Nenhuma inscrição ainda" texto="As inscrições deste evento aparecem aqui assim que as pessoas começarem a se inscrever pelo site." />
      )}
    </>
  );
}

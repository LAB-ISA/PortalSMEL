import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { TabelaInscricoes } from "@/components/admin/TabelaInscricoes";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { doEvento, provasDoEvento } from "@/lib/admin";
import { inscricoesAdmin } from "@/lib/dados";

export const metadata: Metadata = { title: "Inscrições" };

export default async function PaginaAdminInscricoes({ params }: PageProps<"/admin/eventos/[evento]/inscricoes">) {
  const { evento } = await eventoDaRota(params);
  const inscricoes = doEvento(inscricoesAdmin, evento);
  return (
    <>
      <CabecalhoAdmin titulo="Inscrições" descricao="Busque, filtre e acompanhe cada inscrição. Abra uma linha para ver detalhes e agir." />
      {inscricoes.length ? (
        <TabelaInscricoes
          inscricoes={inscricoes}
          provas={provasDoEvento(evento)}
          modalidades={evento.modalidades.filter((m) => m.situacao === "aberta").map((m) => ({ slug: m.slug, nome: m.nome }))}
        />
      ) : (
        <SemDados titulo="Nenhuma inscrição ainda" texto="As inscrições deste evento aparecem aqui assim que as pessoas começarem a se inscrever pelo site." />
      )}
    </>
  );
}

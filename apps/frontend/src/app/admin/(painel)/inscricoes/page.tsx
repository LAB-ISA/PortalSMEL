import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { TabelaInscricoes } from "@/components/admin/TabelaInscricoes";
import { inscricoesAdmin, modalidades } from "@/lib/dados";

export const metadata: Metadata = { title: "Inscrições" };

export default function PaginaAdminInscricoes() {
  const provas = Object.fromEntries(modalidades.flatMap((m) => m.categorias.map((c) => [c.id, `${m.nome} · ${c.nome}`])));
  return (
    <>
      <CabecalhoAdmin titulo="Inscrições" descricao="Busque, filtre e acompanhe cada inscrição. Abra uma linha para ver detalhes e agir." />
      <TabelaInscricoes
        inscricoes={inscricoesAdmin}
        provas={provas}
        modalidades={modalidades.filter((m) => m.situacao === "aberta").map((m) => ({ slug: m.slug, nome: m.nome }))}
      />
    </>
  );
}

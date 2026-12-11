import type { Metadata } from "next";
import { connection } from "next/server";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { PainelFestival } from "@/components/admin/PainelFestival";
import { VisaoGeralEvento } from "@/components/admin/VisaoGeralEvento";
import { exigirAdmin } from "@/lib/api/admin";
import {
  buscarRelatorioEvento,
  buscarResumoEvento,
  listarDocumentosParaAnalise,
  listarInscricoesPainel,
} from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Visão geral" };

export default async function PaginaVisaoGeral({ params }: PageProps<"/admin/eventos/[evento]">) {
  await connection();
  const [{ evento, base }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const [resumo, relatorio, inscricoes, documentos] = await Promise.all([
    buscarResumoEvento(token, evento.slug),
    buscarRelatorioEvento(token, evento.slug),
    listarInscricoesPainel(token, evento.slug),
    listarDocumentosParaAnalise(token, evento.slug),
  ]);

  if (relatorio.totalInscricoes === 0 && documentos.length === 0) {
    return <VisaoGeralEvento evento={evento} base={base} />;
  }

  return (
    <PainelFestival
      evento={evento}
      base={base}
      resumo={resumo}
      relatorio={relatorio}
      inscricoes={inscricoes}
      documentosPendentes={documentos.filter((d) => d.status === "EM_ANALISE").length}
    />
  );
}

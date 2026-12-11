import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { CheckIn } from "@/components/admin/CheckIn";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Check-in" };

export default async function PaginaCheckIn({ params, searchParams }: PageProps<"/admin/eventos/[evento]/check-in">) {
  const [{ evento }, { token }, busca] = await Promise.all([eventoDaRota(params), exigirAdmin(), searchParams]);
  const confirmadas = await listarInscricoesPainel(token, evento.slug, { status: "CONFIRMADA" });
  const protocolo = typeof busca.protocolo === "string" ? busca.protocolo.slice(0, 30) : "";
  return (
    <>
      <CabecalhoAdmin
        titulo="Check-in"
        descricao="Marque quem chegou para a prova. Só aparecem as inscrições confirmadas. Sem sinal? Imprima a súmula antes."
      />
      {confirmadas.length ? (
        <CheckIn inscricoes={confirmadas} protocoloInicial={protocolo} sumula={`/admin/sumula/${evento.slug}`} />
      ) : (
        <SemDados titulo="Nenhuma inscrição confirmada" texto="Quando as inscrições forem confirmadas (documentos aprovados), elas aparecem aqui para o check-in." />
      )}
    </>
  );
}

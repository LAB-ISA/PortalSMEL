import type { StatusInscricao } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { TabelaInscricoes } from "@/components/admin/TabelaInscricoes";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { provasDoEvento } from "@/lib/admin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Inscrições" };

const STATUS_VALIDOS = new Set<StatusInscricao>([
  "confirmada",
  "em_analise",
  "pendente_documentos",
  "aguardando_equipe",
  "aguardando_autorizacao",
  "lista_espera",
  "cancelada",
]);

const FILTROS_VALIDOS = new Set(["todas", "analise", "pendencias", "confirmadas", "fila", "canceladas"] as const);

export default async function PaginaAdminInscricoes({
  params,
  searchParams,
}: PageProps<"/admin/eventos/[evento]/inscricoes">) {
  await connection();
  const [{ evento }, { token }, query] = await Promise.all([eventoDaRota(params), exigirAdmin(), searchParams]);
  const inscricoes = await listarInscricoesPainel(token, evento.slug, { incluirCanceladas: true });

  const filtroParam = typeof query.filtro === "string" ? query.filtro : undefined;
  const filtroInicial =
    filtroParam && FILTROS_VALIDOS.has(filtroParam as "todas" | "analise" | "pendencias" | "confirmadas" | "fila" | "canceladas")
      ? (filtroParam as "todas" | "analise" | "pendencias" | "confirmadas" | "fila" | "canceladas")
      : "todas";

  const statusParam = typeof query.status === "string" ? query.status : undefined;
  const statusInicial: StatusInscricao | "todos" =
    statusParam && STATUS_VALIDOS.has(statusParam as StatusInscricao) ? (statusParam as StatusInscricao) : "todos";

  const inscricaoInicialId = typeof query.inscricao === "string" ? query.inscricao : null;

  return (
    <>
      <CabecalhoAdmin
        titulo="Inscrições"
        descricao="Busque, filtre e abra cada inscrição para conferir dados dos participantes, aprovar ou recusar documentos, registrar presença ou cancelar."
      />
      {inscricoes.length ? (
        <TabelaInscricoes
          inscricoes={inscricoes}
          provas={provasDoEvento(evento)}
          modalidades={evento.modalidades.map((m) => ({ slug: m.slug, nome: m.nome }))}
          filtroInicial={filtroInicial}
          statusInicial={statusInicial}
          inscricaoInicialId={inscricaoInicialId}
        />
      ) : (
        <SemDados titulo="Nenhuma inscrição ainda" texto="As inscrições deste evento aparecem aqui assim que as pessoas começarem a se inscrever pelo site." />
      )}
    </>
  );
}

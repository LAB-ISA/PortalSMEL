import "server-only";
import type {
  AvisoInscritosAdmin,
  DashboardEventoResumo,
  DocumentoAnaliseAdmin,
  InscricaoDetalhe,
  InscricaoPainelItem,
  PrestacaoContasEvento,
  RelatorioEventoAdmin,
  ResumoPendenciasEvento,
} from "@festival-de-verao/shared-types";
import { api } from "./cliente";

export function buscarPendenciasEventos(token: string): Promise<ResumoPendenciasEvento[]> {
  return api<ResumoPendenciasEvento[]>("/admin/dashboard/pendencias-eventos", { token });
}

export function buscarResumoEvento(token: string, eventoSlug: string): Promise<DashboardEventoResumo> {
  return api<DashboardEventoResumo>(`/admin/dashboard/resumo?eventoSlug=${encodeURIComponent(eventoSlug)}`, { token });
}

export function listarInscricoesPainel(
  token: string,
  eventoSlug: string,
  opcoes: { incluirCanceladas?: boolean; status?: string } = {},
): Promise<InscricaoPainelItem[]> {
  const qs = new URLSearchParams({ eventoSlug });
  if (opcoes.incluirCanceladas) qs.set("incluirCanceladas", "true");
  if (opcoes.status) qs.set("status", opcoes.status);
  return api<InscricaoPainelItem[]>(`/admin/inscricoes?${qs.toString()}`, { token });
}

/** `modalidadeSlug` só vale junto com `eventoSlug` (o mesmo slug de modalidade existe em vários eventos). */
export function listarDocumentosParaAnalise(
  token: string,
  eventoSlug?: string,
  modalidadeSlug?: string,
): Promise<DocumentoAnaliseAdmin[]> {
  const qs = new URLSearchParams();
  if (eventoSlug) {
    qs.set("eventoSlug", eventoSlug);
    if (modalidadeSlug) qs.set("modalidadeSlug", modalidadeSlug);
  }
  const query = qs.toString();
  return api<DocumentoAnaliseAdmin[]>(`/admin/documentos-pessoa${query ? `?${query}` : ""}`, { token });
}

export function buscarRelatorioEvento(
  token: string,
  eventoSlug: string,
  filtros: { periodo?: string; modalidadeSlug?: string; status?: string } = {},
): Promise<RelatorioEventoAdmin> {
  const qs = new URLSearchParams();
  if (filtros.periodo && ["abertura", "7", "30"].includes(filtros.periodo)) qs.set("periodo", filtros.periodo);
  if (filtros.modalidadeSlug && filtros.modalidadeSlug !== "todas") qs.set("modalidadeSlug", filtros.modalidadeSlug);
  if (filtros.status && filtros.status !== "todas") qs.set("status", filtros.status);
  const query = qs.toString();
  return api<RelatorioEventoAdmin>(
    `/admin/eventos/${encodeURIComponent(eventoSlug)}/relatorios${query ? `?${query}` : ""}`,
    { token },
  );
}

/** Avisos em massa do evento (o gestor vê só os das modalidades dele). */
export function listarAvisos(token: string, eventoSlug: string): Promise<AvisoInscritosAdmin[]> {
  return api<AvisoInscritosAdmin[]>(`/admin/avisos?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

export function buscarInscricaoBalcao(token: string, id: string): Promise<InscricaoDetalhe> {
  return api<InscricaoDetalhe>(`/admin/balcao/inscricoes/${encodeURIComponent(id)}`, { token });
}

/** Relatório de prestação de contas do evento (participantes, presença e comparação entre edições). */
export function buscarPrestacaoContas(token: string, eventoSlug: string): Promise<PrestacaoContasEvento> {
  return api<PrestacaoContasEvento>(`/admin/eventos/${encodeURIComponent(eventoSlug)}/prestacao-contas`, { token });
}

"use server";

import type {
  DocumentoAnaliseAdmin,
  PresencaDiaApi,
  PromocaoFilaManualResposta,
} from "@festival-de-verao/shared-types";
import { revalidatePath, updateTag } from "next/cache";
import { exigirAdmin } from "@/lib/api/admin";
import { api, ErroApi } from "@/lib/api/cliente";

export interface ResultadoAcaoPainel<T = void> {
  ok: boolean;
  mensagem?: string;
  erro?: string;
  dados?: T;
}

function tratarErro(e: unknown): ResultadoAcaoPainel<never> {
  if (e instanceof ErroApi) return { ok: false, erro: e.message };
  console.error("[painel-festival]", e instanceof Error ? e.message : "Erro inesperado");
  return { ok: false, erro: "Não foi possível concluir a operação. Tente novamente." };
}

export async function cancelarInscricaoAdmin(
  inscricaoId: string,
  motivo: string,
): Promise<ResultadoAcaoPainel<{ promovidas: number }>> {
  const { token } = await exigirAdmin();
  const motivoLimpo = motivo.trim();
  if (motivoLimpo.length < 5) {
    return { ok: false, erro: "Informe o motivo do cancelamento com pelo menos 5 caracteres." };
  }
  try {
    const res = await api<{ inscricoesPromovidas?: unknown[] }>(
      `/admin/inscricoes/${encodeURIComponent(inscricaoId)}/cancelar`,
      { metodo: "POST", token, corpo: { motivo: motivoLimpo } },
    );
    // A vaga liberada muda os números das páginas públicas (vagas restantes).
    updateTag("eventos");
    revalidatePath("/admin", "layout");
    const promovidas = res.inscricoesPromovidas?.length ?? 0;
    return {
      ok: true,
      mensagem: promovidas
        ? "Inscrição cancelada e próximo da fila convocado automaticamente."
        : "Inscrição cancelada.",
      dados: { promovidas },
    };
  } catch (e) {
    return tratarErro(e);
  }
}

export async function atualizarPresencaAdmin(
  inscricaoId: string,
  presencaDia: PresencaDiaApi,
): Promise<ResultadoAcaoPainel> {
  const { token } = await exigirAdmin();
  try {
    await api(`/admin/inscricoes/${encodeURIComponent(inscricaoId)}/presenca`, {
      metodo: "PATCH",
      token,
      corpo: { presencaDia },
    });
    revalidatePath("/admin", "layout");
    return { ok: true, mensagem: "Presença atualizada." };
  } catch (e) {
    return tratarErro(e);
  }
}

export async function promoverListaEsperaAdmin(
  inscricaoId: string,
): Promise<ResultadoAcaoPainel<PromocaoFilaManualResposta>> {
  const { token } = await exigirAdmin();
  try {
    const res = await api<PromocaoFilaManualResposta>(
      `/admin/inscricoes/${encodeURIComponent(inscricaoId)}/promover-fila`,
      { metodo: "POST", token },
    );
    updateTag("eventos");
    revalidatePath("/admin", "layout");
    return { ok: true, mensagem: res.message, dados: res };
  } catch (e) {
    return tratarErro(e);
  }
}

export async function avaliarDocumentoAdmin(
  documentoId: string,
  status: "APROVADO" | "RECUSADO",
  motivoRecusa?: string,
): Promise<ResultadoAcaoPainel<DocumentoAnaliseAdmin>> {
  const { token } = await exigirAdmin();
  const motivoLimpo = motivoRecusa?.trim();
  if (status === "RECUSADO" && (!motivoLimpo || motivoLimpo.length < 5)) {
    return { ok: false, erro: "Informe o motivo da recusa com pelo menos 5 caracteres." };
  }
  try {
    const dados = await api<DocumentoAnaliseAdmin>(
      `/admin/documentos-pessoa/${encodeURIComponent(documentoId)}/avaliar`,
      {
        metodo: "PATCH",
        token,
        corpo: {
          status,
          ...(status === "RECUSADO" ? { motivoRecusa: motivoLimpo } : { motivoRecusa: null }),
        },
      },
    );
    revalidatePath("/admin", "layout");
    return {
      ok: true,
      mensagem: status === "APROVADO" ? "Documento aprovado." : "Documento recusado.",
      dados,
    };
  } catch (e) {
    return tratarErro(e);
  }
}

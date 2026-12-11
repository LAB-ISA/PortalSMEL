import "server-only";
import type { MatriculaAdmin, MatriculaDetalhe, MatriculaResumo } from "@festival-de-verao/shared-types";
import { api, ErroApi } from "./cliente";

/** Leituras de matrícula no servidor do Next. Sem cache: cada pessoa vê as suas. */

export function listarMinhasMatriculas(token: string): Promise<MatriculaResumo[]> {
  return api<MatriculaResumo[]>("/matriculas/minhas", { token });
}

/** null quando não existe ou não é de quem pediu (a API responde 404 nos dois casos). */
export async function buscarMinhaMatricula(token: string, id: string): Promise<MatriculaDetalhe | null> {
  try {
    return await api<MatriculaDetalhe>(`/matriculas/minhas/${encodeURIComponent(id)}`, { token });
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return null;
    throw e;
  }
}

/** Painel: matrículas das turmas de um projeto, com o token da organização. */
export function listarMatriculasDoProjeto(token: string, projetoSlug: string): Promise<MatriculaAdmin[]> {
  return api<MatriculaAdmin[]>(`/admin/projetos/${encodeURIComponent(projetoSlug)}/matriculas`, { token });
}

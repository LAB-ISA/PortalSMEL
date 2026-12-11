"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import type { EstadoFormulario } from "@/lib/formulario";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";
import { lerTurma } from "@/lib/turma";

/**
 * Ações do painel nos projetos (escolinhas): criar e editar turma e cancelar matrícula. Ficam fora de
 * acoes-conteudo.ts para não misturar com eventos e notícias. Quem pode é decidido pela API (só ADMIN).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "").trim();

async function token(): Promise<string> {
  const t = await lerToken("admin");
  if (!t) redirect(urlSessaoExpirada("admin", null));
  return t;
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect(urlSessaoExpirada("admin", null));
    if (e.status === 403 && e.codigo === "TROCAR_SENHA") redirect(CAMINHO_TROCAR_SENHA);
    return e.message;
  }
  throw e;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Cria (sem `turmaId`) ou edita a turma. Vagas e documentos aparecem no site: expira a tag "projetos". */
export async function salvarTurma(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const projeto = texto(form, "projeto");
  const turmaId = texto(form, "turmaId");
  if (!SLUG.test(projeto) || (turmaId && !UUID.test(turmaId))) return { erro: "Turma inválida. Recarregue a página." };
  const leitura = lerTurma(form);
  if ("erros" in leitura) {
    return { erro: "Confira os campos marcados.", erros: leitura.erros, valores: leitura.valores };
  }

  let promovidas = 0;
  try {
    const caminho = `/admin/projetos/${projeto}/turmas${turmaId ? `/${turmaId}` : ""}` as const;
    const r = await api<{ id: string; promovidas?: number }>(caminho, {
      metodo: turmaId ? "PATCH" : "POST",
      token: await token(),
      corpo: leitura.dados,
    });
    promovidas = r.promovidas ?? 0;
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: leitura.valores };
  }
  updateTag("projetos");
  if (!turmaId) redirect(`/admin/projetos/${projeto}?turma=criada`);
  refresh();
  return {
    ok: true,
    mensagem: promovidas
      ? `Turma salva. ${plural(promovidas, "pessoa da fila ganhou", "pessoas da fila ganharam")} a vaga e vai receber e-mail.`
      : "Turma salva.",
  };
}

/** Cancela a matrícula pela organização (motivo obrigatório); a vaga passa para a fila na hora. */
export async function cancelarMatriculaAdmin(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const projeto = texto(form, "projeto");
  const id = texto(form, "id");
  const motivo = texto(form, "motivo");
  if (!SLUG.test(projeto) || !UUID.test(id)) return { erro: "Matrícula inválida. Recarregue a página." };
  if (motivo.length < 5) return { erro: "Informe o motivo com pelo menos 5 caracteres.", valores: { motivo } };
  try {
    const r = await api<{ protocolo: string; promovidas: number }>(
      `/admin/projetos/${projeto}/matriculas/${id}/cancelar`,
      { metodo: "POST", token: await token(), corpo: { motivo } },
    );
    updateTag("projetos");
    refresh();
    return {
      ok: true,
      mensagem: r.promovidas
        ? `Matrícula ${r.protocolo} cancelada. A vaga foi para a próxima pessoa da fila.`
        : `Matrícula ${r.protocolo} cancelada.`,
    };
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: { motivo } };
  }
}

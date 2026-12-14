"use server";

import { LIMITE_LEGENDA_FOTO } from "@festival-de-verao/shared-types";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import type { EstadoFormulario } from "@/lib/formulario";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";

/**
 * Galeria de fotos do evento no painel. Quem pode o quê (admin, gestor da modalidade) é decidido pela API; aqui só
 * confere o formato e limpa a tag `galeria` do site.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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

/**
 * Uma foto do lote (a tela chama uma vez por foto, já reduzida no navegador). Não atualiza a tela: a tela faz isso no
 * fim do lote, para não recarregar a cada foto.
 */
export async function enviarFotoGaleria(form: FormData): Promise<{ ok: true } | { erro: string }> {
  const eventoId = texto(form, "eventoId");
  const modalidadeId = texto(form, "modalidadeId");
  const legenda = texto(form, "legenda");
  const arquivo = form.get("arquivo");
  if (!UUID.test(eventoId)) return { erro: "Evento inválido." };
  if (modalidadeId && !UUID.test(modalidadeId)) return { erro: "Modalidade inválida." };
  if (legenda.length > LIMITE_LEGENDA_FOTO) return { erro: `A legenda passa de ${LIMITE_LEGENDA_FOTO} caracteres.` };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a foto." };

  const corpo = new FormData();
  corpo.set("arquivo", arquivo);
  if (modalidadeId) corpo.set("modalidadeId", modalidadeId);
  if (legenda) corpo.set("legenda", legenda);
  try {
    await api(`/admin/eventos/${eventoId}/fotos`, { metodo: "POST", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  updateTag("galeria");
  return { ok: true };
}

/** Fim do lote: atualiza a lista de fotos do painel. */
export async function concluirEnvioGaleria(): Promise<void> {
  refresh();
}

export async function editarFotoGaleria(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  const modalidadeId = texto(form, "modalidadeId");
  const legenda = texto(form, "legenda");
  if (!UUID.test(id)) return { erro: "Foto inválida." };
  if (modalidadeId && !UUID.test(modalidadeId)) return { erro: "Modalidade inválida." };
  if (legenda.length > LIMITE_LEGENDA_FOTO) return { erro: `A legenda passa de ${LIMITE_LEGENDA_FOTO} caracteres.` };
  try {
    await api(`/admin/fotos-galeria/${id}`, {
      metodo: "PATCH",
      token: await token(),
      corpo: { legenda: legenda || null, modalidadeId: modalidadeId || null },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  updateTag("galeria");
  refresh();
  return { ok: true, mensagem: "Foto atualizada." };
}

export async function removerFotoGaleria(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  if (!UUID.test(id)) return { erro: "Foto inválida." };
  try {
    await api(`/admin/fotos-galeria/${id}`, { metodo: "DELETE", token: await token() });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  updateTag("galeria");
  refresh();
  return { ok: true, mensagem: "Foto removida." };
}

/** Link do álbum completo (só admin; vazio tira o botão do site). */
export async function salvarAlbumEvento(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "eventoId");
  const albumUrl = texto(form, "albumUrl");
  if (!UUID.test(id)) return { erro: "Evento inválido." };
  if (albumUrl && !/^https:\/\/\S+$/.test(albumUrl)) return { erro: "Use um link que comece com https://", valores: { albumUrl } };
  try {
    await api(`/admin/eventos/${id}`, { metodo: "PATCH", token: await token(), corpo: { albumUrl: albumUrl || null } });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: { albumUrl } };
  }
  updateTag("galeria");
  refresh();
  return { ok: true, mensagem: albumUrl ? "Link do álbum salvo." : "Link do álbum retirado.", valores: { albumUrl } };
}

import "server-only";
import type {
  Evento,
  GaleriaEventoAdmin,
  GestorAdmin,
  Noticia,
  PessoaAtendimento,
  ResumoAvaliacoes,
  Projeto,
  Resultado,
  TipoDocumentoAdmin,
  TipoDocumentoResumo,
} from "@festival-de-verao/shared-types";
import { api } from "./cliente";
import { buscarRedes } from "./conteudo";

/**
 * Leituras do painel: sem cache e sempre com o token da organização. Trazem também o que ainda não está publicado
 * (rascunhos de resultado, eventos despublicados).
 */

export function listarEventosAdmin(token: string): Promise<Evento[]> {
  return api<Evento[]>("/admin/eventos", { token });
}

export async function buscarEventoAdmin(token: string, slug: string): Promise<Evento | null> {
  return (await listarEventosAdmin(token)).find((e) => e.slug === slug) ?? null;
}

export function listarProjetosAdmin(token: string): Promise<Projeto[]> {
  return api<Projeto[]>("/admin/projetos", { token });
}

export async function buscarProjetoAdmin(token: string, slug: string): Promise<Projeto | null> {
  return (await listarProjetosAdmin(token)).find((p) => p.slug === slug) ?? null;
}

export function listarResultadosAdmin(token: string, eventoSlug: string): Promise<Resultado[]> {
  return api<Resultado[]>(`/admin/resultados?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

/** Inscritos confirmados por categoria do evento (id da categoria → nomes), também das categorias sem resultado. */
export function listarInscritosResultadosAdmin(token: string, eventoSlug: string): Promise<Record<string, string[]>> {
  return api<Record<string, string[]>>(`/admin/resultados/inscritos?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

/** O que o painel precisa da modalidade além do que vem no evento (documentos por slug, data da prova, contato). */
export interface ModalidadeAdmin {
  id: string;
  slug: string;
  /** Slugs dos tipos de documento exigidos, na ordem. */
  documentos: string[];
  /** AAAA-MM-DD. */
  dataProva: string | null;
  contatoNome: string | null;
  /** Gestor de modalidade que cuida dela (null = só a administração geral). */
  coordenadorId: string | null;
}

export function listarModalidadesAdmin(token: string, eventoSlug: string): Promise<ModalidadeAdmin[]> {
  return api<ModalidadeAdmin[]>(`/admin/modalidades?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

/** Notícias do painel, inclusive as não publicadas. */
export function listarNoticiasAdmin(token: string): Promise<Noticia[]> {
  return api<Noticia[]>("/admin/noticias", { token });
}

export async function buscarNoticiaAdmin(token: string, slug: string): Promise<Noticia | null> {
  return (await listarNoticiasAdmin(token)).find((n) => n.slug === slug) ?? null;
}

/** Tipos de documento que uma modalidade pode exigir (lista pública). */
export function listarTiposDocumento(): Promise<TipoDocumentoResumo[]> {
  return api<TipoDocumentoResumo[]>("/tipos-documento");
}

/** Todos os tipos de documento (inclusive desativados) e onde cada um é pedido. */
export function listarTiposDocumentoAdmin(token: string): Promise<TipoDocumentoAdmin[]> {
  return api<TipoDocumentoAdmin[]>("/admin/tipos-documento", { token });
}

/** Gestores de modalidade (só a administração geral pode listar). */
export function listarGestores(token: string): Promise<GestorAdmin[]> {
  return api<GestorAdmin[]>("/admin/gestores", { token });
}

/** Atendimento (só a administração geral): contas por nome, CPF ou e-mail. */
export function buscarPessoasAtendimento(token: string, busca: string): Promise<PessoaAtendimento[]> {
  return api<PessoaAtendimento[]>(`/admin/atendimento/pessoas?busca=${encodeURIComponent(busca)}`, { token });
}

/** Pesquisa de satisfação do evento (gestor recebe só as modalidades dele). */
export function buscarResumoAvaliacoes(token: string, eventoSlug: string): Promise<ResumoAvaliacoes> {
  return api<ResumoAvaliacoes>(`/admin/avaliacoes?evento=${encodeURIComponent(eventoSlug)}`, { token });
}

/** O Instagram é público; o painel lê o mesmo valor do site. */
export const buscarRedesAdmin = buscarRedes;

/** Fotos da galeria do evento no painel (o gestor recebe só as das modalidades dele) e o link do álbum completo. */
export function listarFotosAdmin(token: string, eventoId: string): Promise<GaleriaEventoAdmin> {
  return api<GaleriaEventoAdmin>(`/admin/eventos/${encodeURIComponent(eventoId)}/fotos`, { token });
}

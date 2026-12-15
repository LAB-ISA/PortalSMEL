import "server-only";
import type { ChaveFotoCapa, Evento, FotoCapa, GaleriaEvento, Modalidade, Noticia, Projeto, Redes, Resultado } from "@festival-de-verao/shared-types";
import { cacheLife, cacheTag } from "next/cache";
import { eventoNoMomento, modalidadeNoMomento } from "../abertura";
import { api, ErroApi } from "./cliente";

/**
 * Conteúdo público do site. Tudo fica em cache por alguns minutos com uma tag por assunto; o painel limpa a tag
 * (`updateTag`) quando salva, então a mudança aparece na hora. Quem chama precisa ter feito `await connection()`
 * antes: nada daqui roda no build (o CI faz o build sem API).
 */

/** 404 da API vira `null` (a página mostra o "não encontrado"); qualquer outro erro sobe para a tela de erro. */
async function ouNulo<T>(busca: Promise<T>): Promise<T | null> {
  try {
    return await busca;
  } catch (erro) {
    if (erro instanceof ErroApi && erro.status === 404) return null;
    throw erro;
  }
}

/**
 * Eventos e modalidades: o que vem da API fica em cache, mas a situação da inscrição (aberta, em breve, encerrada) é
 * recalculada a cada pedido pelas datas (`src/lib/abertura.ts`), para abrir na hora marcada mesmo com o cache.
 */
export async function buscarEventos(): Promise<Evento[]> {
  const agora = new Date();
  return (await buscarEventosEmCache()).map((e) => eventoNoMomento(e, agora));
}

export async function buscarEventoPorSlug(slug: string): Promise<Evento | null> {
  const evento = await buscarEventoPorSlugEmCache(slug);
  return evento && eventoNoMomento(evento, new Date());
}

export async function buscarModalidade(evento: string, modalidade: string): Promise<Modalidade | null> {
  const achada = await buscarModalidadeEmCache(evento, modalidade);
  return achada && modalidadeNoMomento(achada, new Date());
}

async function buscarEventosEmCache(): Promise<Evento[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("eventos");
  return api<Evento[]>("/eventos", { emCache: true });
}

async function buscarEventoPorSlugEmCache(slug: string): Promise<Evento | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("eventos");
  return ouNulo(api<Evento>(`/eventos/${encodeURIComponent(slug)}`, { emCache: true }));
}

async function buscarModalidadeEmCache(evento: string, modalidade: string): Promise<Modalidade | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("eventos");
  return ouNulo(api<Modalidade>(`/eventos/${encodeURIComponent(evento)}/modalidades/${encodeURIComponent(modalidade)}`, { emCache: true }));
}

export async function buscarProjetos(): Promise<Projeto[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("projetos");
  return api<Projeto[]>("/projetos", { emCache: true });
}

export async function buscarProjetoPorSlug(slug: string): Promise<Projeto | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("projetos");
  return ouNulo(api<Projeto>(`/projetos/${encodeURIComponent(slug)}`, { emCache: true }));
}

export async function buscarNoticias(): Promise<Noticia[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("noticias");
  return api<Noticia[]>("/noticias", { emCache: true });
}

export async function buscarNoticiaPorSlug(slug: string): Promise<Noticia | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("noticias");
  return ouNulo(api<Noticia>(`/noticias/${encodeURIComponent(slug)}`, { emCache: true }));
}

export async function buscarResultados(eventoSlug: string): Promise<Resultado[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("resultados");
  return api<Resultado[]>(`/resultados?evento=${encodeURIComponent(eventoSlug)}`, { emCache: true });
}

export async function buscarFotosCapa(): Promise<Partial<Record<ChaveFotoCapa, FotoCapa>>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("fotos");
  const fotos = await api<FotoCapa[]>("/fotos", { emCache: true });
  return Object.fromEntries(fotos.map((f) => [f.chave, f]));
}

export async function buscarRedes(): Promise<Redes> {
  "use cache";
  cacheLife("minutes");
  cacheTag("redes");
  return api<Redes>("/redes", { emCache: true });
}

/** Fotos da galeria do evento (mais recentes primeiro) e o link do álbum completo; `null` se o evento não existe. */
export async function buscarGaleria(slug: string, modalidade?: string): Promise<GaleriaEvento | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("galeria");
  const filtro = modalidade ? `?modalidade=${encodeURIComponent(modalidade)}` : "";
  return ouNulo(api<GaleriaEvento>(`/eventos/${encodeURIComponent(slug)}/fotos${filtro}`, { emCache: true }));
}

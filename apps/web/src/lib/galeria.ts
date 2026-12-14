import type { FotoGaleria } from "@festival-de-verao/shared-types";

/** Modalidades que têm foto (para o filtro), em ordem de nome; as fotos gerais do evento não entram. */
export function modalidadesDaGaleria(fotos: FotoGaleria[]): { slug: string; nome: string; total: number }[] {
  const porSlug = new Map<string, { slug: string; nome: string; total: number }>();
  for (const f of fotos) {
    if (!f.modalidadeSlug) continue;
    const m = porSlug.get(f.modalidadeSlug) ?? { slug: f.modalidadeSlug, nome: f.modalidadeNome ?? f.modalidadeSlug, total: 0 };
    m.total += 1;
    porSlug.set(f.modalidadeSlug, m);
  }
  return [...porSlug.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Fotos de uma modalidade; `null` devolve todas. */
export function fotosDaModalidade(fotos: FotoGaleria[], slug: string | null): FotoGaleria[] {
  return slug ? fotos.filter((f) => f.modalidadeSlug === slug) : fotos;
}

/** As primeiras `n` fotos (já vêm das mais recentes para as mais antigas). */
export function amostra(fotos: FotoGaleria[], n: number): FotoGaleria[] {
  return fotos.slice(0, n);
}

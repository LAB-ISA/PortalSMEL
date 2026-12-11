import type { Noticia } from '@festival-de-verao/shared-types';

export interface NoticiaRow {
  id: string;
  slug: string;
  titulo: string;
  data: Date;
  resumo: string;
  corpo: string;
  imagem: string | null;
  publicada: boolean;
  evento: { slug: string; publicado: boolean } | null;
}

/** O corpo é texto puro: um parágrafo por bloco separado por linha em branco. */
export function dividirParagrafos(corpo: string): string[] {
  return corpo
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

export function mapNoticia(
  n: NoticiaRow,
  urlImagem: (nome: string | null) => string | null,
): Noticia {
  return {
    id: n.id,
    slug: n.slug,
    titulo: n.titulo,
    dataISO: n.data.toISOString().slice(0, 10),
    resumo: n.resumo,
    paragrafos: dividirParagrafos(n.corpo),
    publicada: n.publicada,
    imagem: urlImagem(n.imagem),
    // Link para o evento só quando ele aparece no site.
    eventoSlug: n.evento?.publicado ? n.evento.slug : null,
  };
}

import type { Modalidade } from "@/lib/tipos";

/**
 * Ícones de modalidade da pasta de ícones do cofre (PORTALSMEL/1-icones), copiados para public/icones/modalidades.
 * Modalidade sem ícone próprio fica com o ícone de traço de Icone.tsx.
 */
const pictogramas: Record<string, string> = {
  surf: "/icones/modalidades/surf.svg",
  futevolei: "/icones/modalidades/futvolei.svg",
  "volei-de-praia": "/icones/modalidades/volei-de-praia.svg",
  "beach-tennis": "/icones/modalidades/beachtennis.svg",
};

/** Fotos reais da modalidade (pasta 4-fotos do cofre), em WebP. Sem foto, o cartão usa a cor da modalidade com o ícone. */
const fotos: Record<string, { src: string; posicao?: string }> = {
  surf: { src: "/fotos/festival/surf.webp" },
  futevolei: { src: "/fotos/festival/futevolei.webp", posicao: "50% 30%" },
  "volei-de-praia": { src: "/fotos/festival/volei-de-praia.webp", posicao: "60% 50%" },
  "canoa-oc6": { src: "/fotos/festival/canoa-oc6.webp", posicao: "40% 60%" },
};

export function pictogramaModalidade(m: Pick<Modalidade, "slug">): string | undefined {
  return pictogramas[m.slug];
}

export function fotoModalidade(m: Pick<Modalidade, "slug">) {
  return fotos[m.slug];
}

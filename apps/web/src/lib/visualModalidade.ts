import type { IconeConteudo, IdPictograma, Modalidade } from "@festival-de-verao/shared-types";

/**
 * Banco de ícones esportivos do portal (pasta 1-icones do cofre), copiados para public/icones/modalidades
 * com o desenho recortado para ocupar 90% da caixa. É a lista que aparece no formulário de modalidade.
 */
export const pictogramasEsporte: { id: IdPictograma; rotulo: string; src: string }[] = [
  { id: "surf", rotulo: "Surf", src: "/icones/modalidades/surf.svg" },
  { id: "bodysurf", rotulo: "Bodysurf", src: "/icones/modalidades/bodysurf.svg" },
  { id: "natacao", rotulo: "Natação", src: "/icones/modalidades/natacao.svg" },
  { id: "futevolei", rotulo: "Futevôlei", src: "/icones/modalidades/futvolei.svg" },
  { id: "volei-de-praia", rotulo: "Vôlei de praia", src: "/icones/modalidades/volei-de-praia.svg" },
  { id: "volei", rotulo: "Vôlei", src: "/icones/modalidades/volei.svg" },
  { id: "beach-tennis", rotulo: "Beach tennis", src: "/icones/modalidades/beachtennis.svg" },
  { id: "futmesa", rotulo: "Futmesa", src: "/icones/modalidades/futmesa.svg" },
  { id: "altinha", rotulo: "Altinha", src: "/icones/modalidades/altinha.svg" },
  { id: "bodyboard", rotulo: "Bodyboard", src: "/icones/modalidades/bodyboard.svg" },
  { id: "skimboard", rotulo: "Skimboard", src: "/icones/modalidades/skimboard.svg" },
  { id: "sup", rotulo: "SUP", src: "/icones/modalidades/sup.svg" },
  { id: "canoa-oc6", rotulo: "Canoa havaiana (OC6)", src: "/icones/modalidades/canoa-oc6.svg" },
  { id: "canoagem-de-velocidade", rotulo: "Canoagem", src: "/icones/modalidades/canoagem.svg" },
];

/** Ícones de traço para modalidade que ainda não tem desenho próprio no banco (canoa, SUP, beach soccer, corrida). */
export const iconesGenericos: { id: IconeConteudo; rotulo: string }[] = [
  { id: "ondas", rotulo: "Ondas" },
  { id: "remo", rotulo: "Remo" },
  { id: "bola", rotulo: "Bola" },
  { id: "raquete", rotulo: "Raquete" },
  { id: "pessoas", rotulo: "Pessoas" },
  { id: "sol", rotulo: "Sol" },
];

/** Fotos reais da modalidade (pasta 4-fotos do cofre), em WebP. Sem foto, o cartão usa a cor da modalidade com o ícone. */
const fotos: Record<string, { src: string; posicao?: string }> = {
  surf: { src: "/fotos/festival/surf.webp" },
  futevolei: { src: "/fotos/festival/futevolei.webp", posicao: "50% 30%" },
  "volei-de-praia": { src: "/fotos/festival/volei-de-praia.webp", posicao: "60% 50%" },
  "canoa-oc6": { src: "/fotos/festival/canoa-oc6.webp", posicao: "40% 60%" },
};

export function pictogramaModalidade(m: Pick<Modalidade, "pictograma">): string | undefined {
  return m.pictograma ? pictogramasEsporte.find((p) => p.id === m.pictograma)?.src : undefined;
}

/** A foto enviada pelo painel vale mais que a do código; sem nenhuma, o site usa a cor da modalidade. */
export function fotoModalidade(m: Pick<Modalidade, "slug"> & Partial<Pick<Modalidade, "imagem">>): { src: string; posicao?: string } | undefined {
  if (m.imagem) return { src: m.imagem };
  return fotos[m.slug];
}

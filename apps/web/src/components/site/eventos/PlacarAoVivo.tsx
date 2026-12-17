import type { Modalidade } from "@festival-de-verao/shared-types";
import { connection } from "next/server";
import { buscarAoVivo } from "@/lib/api/ao-vivo";
import { PainelAoVivo } from "./PainelAoVivo";

/**
 * Placar ao vivo da página do evento, organizado por modalidade. A categoria em andamento abre sozinha; a encerrada e
 * a que ainda não começou ficam fechadas, com uma linha de resumo. Vem do chaveamento do painel (o placar aparece
 * assim que o placar é salvo) e some quando nenhuma categoria foi sorteada. Atualiza sozinho.
 */
export async function PlacarAoVivo({
  eventoSlug,
  tema = "portal",
  modalidades = [],
}: {
  eventoSlug: string;
  tema?: "portal" | "festival";
  /** Modalidades do evento, para o ícone de cada uma (sem elas, aparece o troféu). */
  modalidades?: Pick<Modalidade, "slug" | "pictograma" | "icone">[];
}) {
  await connection();
  const aoVivo = await buscarAoVivo(eventoSlug);
  if (!aoVivo || aoVivo.categorias.length === 0) return null;
  const icones = modalidades.map((m) => ({ slug: m.slug, pictograma: m.pictograma, icone: m.icone }));
  return <PainelAoVivo eventoSlug={eventoSlug} inicial={aoVivo} tema={tema} modalidades={icones} />;
}

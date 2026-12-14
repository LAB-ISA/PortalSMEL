import { Lilita_One } from "next/font/google";

/**
 * Letra de vitrine do Festival de Verão (Lilita One). Regra: a Lilita só aparece nos destaques do Festival,
 * em texto grande (a partir de ~28 px no computador e 24 px no celular): o topo e os títulos grandes da página do Festival,
 * a faixa de modalidades dela, o título do topo das páginas da modalidade e da inscrição, e o slide do Festival no
 * carrossel do Calendário. A tela inicial do portal fica toda na Gilroy, inclusive o slide do Festival. O resto, inclusive dentro do Festival (cartões, seções, botões, formulários),
 * fica na Gilroy, a letra do portal. O teste `fonteVitrine.test.ts` falha se ela for usada fora desses arquivos.
 *
 * A fonte é carregada só nas páginas que importam este arquivo (next/font), não no site todo.
 */
const lilita = Lilita_One({
  variable: "--font-lilita",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

/** Classes para pôr no elemento de vitrine: define a variável da fonte e aplica a letra (globals.css, .fonte-vitrine). */
export const fonteVitrine = `${lilita.variable} fonte-vitrine`;

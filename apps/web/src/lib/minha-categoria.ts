import type { Genero, GeneroCategoria } from "@festival-de-verao/shared-types";

/**
 * "Qual categoria é a minha?": quem da conta (a pessoa e os dependentes) cabe em cada categoria da modalidade.
 * Só ajuda a escolher; quem decide é a API na hora da inscrição.
 */

export interface PessoaDaConta {
  nome: string;
  /** AAAA-MM-DD */
  dataNascimento: string;
  genero: Genero | null;
}

interface CategoriaRegras {
  id: string;
  nome: string;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  genero: GeneroCategoria;
}

/**
 * Gênero que vale para a categoria. Muitas foram cadastradas como "livre" com o gênero só no nome ("Masculino Sub 12"),
 * então, quando o cadastro é livre ou misto, o nome decide.
 */
export function generoDaCategoria(c: Pick<CategoriaRegras, "nome" | "genero">): "masculino" | "feminino" | "livre" {
  if (c.genero === "masculino" || c.genero === "feminino") return c.genero;
  if (/\bmist[oa]s?\b/i.test(c.nome)) return "livre";
  if (/\bmasculin[oa]s?\b/i.test(c.nome)) return "masculino";
  if (/\bfeminin[oa]s?\b/i.test(c.nome)) return "feminino";
  return "livre";
}

function cabe(c: CategoriaRegras, p: PessoaDaConta, ano: number): boolean {
  // Idade esportiva: só o ano conta, como no regulamento e na API.
  const idade = ano - Number(p.dataNascimento.slice(0, 4));
  if (c.idadeMinima !== null && idade < c.idadeMinima) return false;
  if (c.idadeMaxima !== null && idade > c.idadeMaxima) return false;
  const genero = generoDaCategoria(c);
  if (genero === "livre" || (p.genero !== "MASCULINO" && p.genero !== "FEMININO")) return true;
  return (genero === "masculino") === (p.genero === "MASCULINO");
}

/** Categorias que servem para alguém (com o primeiro nome de quem cabe) e as outras, na ordem em que vieram. */
export function categoriasParaPessoas(
  categorias: CategoriaRegras[],
  pessoas: PessoaDaConta[],
  ano: number,
): { minhas: { id: string; nomes: string[] }[]; outras: string[] } {
  const minhas: { id: string; nomes: string[] }[] = [];
  const outras: string[] = [];
  for (const c of categorias) {
    const nomes = pessoas.filter((p) => cabe(c, p, ano)).map((p) => p.nome.split(" ")[0]);
    if (nomes.length) minhas.push({ id: c.id, nomes });
    else outras.push(c.id);
  }
  return { minhas, outras };
}

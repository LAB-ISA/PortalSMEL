import type { InscricaoPainelItem } from "@festival-de-verao/shared-types";

/** Funções puras do check-in do dia da prova (tela do painel, súmula e QR do comprovante). */

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * O painel recebe o CPF mascarado (`***.456.789-**`, LGPD). A busca confere os 6 dígitos do meio: o CPF inteiro digitado
 * bate pelos dígitos 4 a 9; um pedaço (3 dígitos ou mais) bate se estiver dentro deles.
 */
function cpfBate(cpfMascarado: string | null, digitos: string): boolean {
  if (!cpfMascarado) return false;
  const meio = cpfMascarado.replace(/\D/g, "");
  if (digitos.length === 11) return meio === digitos.slice(3, 9);
  return meio.includes(digitos);
}

/**
 * Inscrições que batem com a busca: nome de qualquer atleta ou do responsável, equipe, protocolo (inteiro ou parte) ou
 * CPF (inteiro, ou parte dos dígitos do meio, com ou sem pontuação, a partir de 3 dígitos).
 */
export function filtrarCheckin(lista: InscricaoPainelItem[], busca: string): InscricaoPainelItem[] {
  const termo = semAcento(busca.trim());
  if (!termo) return lista;
  const digitos = busca.replace(/\D/g, "");
  const soDigitos = digitos.length >= 3 && /^[\d.\-\s]+$/.test(busca.trim());
  return lista.filter((i) => {
    if (soDigitos && i.integrantes.some((m) => cpfBate(m.cpf, digitos))) return true;
    const textos = [i.protocolo, i.atleta, i.equipe ?? "", ...i.integrantes.map((m) => m.nome)];
    return textos.some((t) => semAcento(t).includes(termo));
  });
}

export interface CategoriaCheckin {
  id: string;
  nome: string;
  modalidade: string;
  total: number;
  presentes: number;
}

/** Categorias com inscrições, em ordem de modalidade e nome, com quantas já chegaram. */
export function categoriasDoCheckin(lista: InscricaoPainelItem[]): CategoriaCheckin[] {
  const porId = new Map<string, CategoriaCheckin>();
  for (const i of lista) {
    const c = porId.get(i.categoriaId) ?? { id: i.categoriaId, nome: i.categoriaNome, modalidade: i.modalidadeNome, total: 0, presentes: 0 };
    c.total += 1;
    if (i.presencaDia === "PRESENTE") c.presentes += 1;
    porId.set(i.categoriaId, c);
  }
  return [...porId.values()].sort((a, b) => a.modalidade.localeCompare(b.modalidade, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Link que o QR do comprovante guarda: abre o check-in do evento já na inscrição (o painel exige login). */
export function urlCheckin(origem: string, eventoSlug: string, protocolo: string): string {
  const base = origem.replace(/\/+$/, "");
  return `${base}/admin/eventos/${encodeURIComponent(eventoSlug)}/check-in?protocolo=${encodeURIComponent(protocolo)}`;
}

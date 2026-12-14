import type { ItemAgenda } from "@/lib/portal";

/** Filtros do Calendário, todos na URL (para compartilhar e para o voltar do navegador funcionar). */
export interface FiltrosCalendario {
  evento?: string;
  modalidade?: string;
  /** "Só as minhas": só vale para quem está logado. */
  minhas?: boolean;
}

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Lê os filtros da URL; valor que não existe nos dados é ignorado, sem erro. */
export function lerFiltrosCalendario(
  busca: Record<string, string | string[] | undefined>,
  validos: { eventos: string[]; modalidades: string[]; logado: boolean },
): FiltrosCalendario {
  const f: FiltrosCalendario = {};
  const evento = primeiro(busca.evento);
  if (evento && validos.eventos.includes(evento)) f.evento = evento;
  const modalidade = primeiro(busca.modalidade);
  if (modalidade && validos.modalidades.includes(modalidade)) f.modalidade = modalidade;
  if (validos.logado && primeiro(busca.minhas) === "1") f.minhas = true;
  return f;
}

/** Link do calendário num mês (AAAA-MM) com os filtros, sempre na mesma ordem. */
export function hrefCalendario(mes: string, f: FiltrosCalendario = {}) {
  const busca = new URLSearchParams({ mes });
  if (f.evento) busca.set("evento", f.evento);
  if (f.modalidade) busca.set("modalidade", f.modalidade);
  if (f.minhas) busca.set("minhas", "1");
  return `/calendario?${busca}`;
}

export const temFiltro = (f: FiltrosCalendario) => Boolean(f.evento || f.modalidade || f.minhas);

/** Aplica os filtros de evento e modalidade (o "Só as minhas" usa as inscrições, em lib/minhasProvas). */
export function filtrarAgenda<T extends Pick<ItemAgenda, "eventoSlug" | "chave">>(itens: T[], f: Pick<FiltrosCalendario, "evento" | "modalidade">) {
  return itens.filter((i) => (!f.evento || i.eventoSlug === f.evento) && (!f.modalidade || i.chave === f.modalidade));
}

/** Quantos filtros estão ligados (o número no botão "Filtros"). */
export const contarFiltros = (f: FiltrosCalendario) => [f.evento, f.modalidade, f.minhas].filter(Boolean).length;

/** Muda um filtro pelo painel. Trocar de evento limpa a modalidade (as modalidades são de cada evento). */
export function mudarFiltro(f: FiltrosCalendario, mudanca: Partial<FiltrosCalendario>): FiltrosCalendario {
  const novo = { ...f, ...mudanca };
  if ("evento" in mudanca && mudanca.evento !== f.evento) delete novo.modalidade;
  for (const k of Object.keys(novo) as (keyof FiltrosCalendario)[]) if (!novo[k]) delete novo[k];
  return novo;
}

/** Tira um filtro pelo chip "×". Tirar o evento tira junto a modalidade dele. */
export function tirarFiltro(f: FiltrosCalendario, chave: keyof FiltrosCalendario): FiltrosCalendario {
  return chave === "evento" ? mudarFiltro(f, { evento: undefined }) : mudarFiltro(f, { [chave]: undefined });
}

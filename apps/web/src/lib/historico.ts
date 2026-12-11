import { TIPOS_ACAO_ADMIN, type TipoAcaoAdmin } from "@festival-de-verao/shared-types";

/** Filtros da tela de histórico, lidos da URL (o que não for válido é ignorado, nunca vira erro). */
export interface FiltrosHistorico {
  tipo?: TipoAcaoAdmin;
  adminId?: string;
  busca?: string;
  pagina: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Busca = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

export function lerFiltrosHistorico(sp: Busca): FiltrosHistorico {
  const tipo = um(sp.tipo);
  const adminId = um(sp.pessoa);
  const busca = um(sp.busca).slice(0, 100);
  const pagina = Number(um(sp.pagina));
  return {
    ...((TIPOS_ACAO_ADMIN as readonly string[]).includes(tipo) ? { tipo: tipo as TipoAcaoAdmin } : {}),
    ...(UUID.test(adminId) ? { adminId } : {}),
    ...(busca ? { busca } : {}),
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
  };
}

/** Query string para a API (nomes da API) ou para a tela (nomes da URL), sem os vazios. */
export function paramsHistorico(f: FiltrosHistorico, destino: "api" | "tela"): string {
  const p = new URLSearchParams();
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.adminId) p.set(destino === "api" ? "adminId" : "pessoa", f.adminId);
  if (f.busca) p.set("busca", f.busca);
  if (f.pagina > 1) p.set("pagina", String(f.pagina));
  const s = p.toString();
  return s ? `?${s}` : "";
}

const FORMATO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "09/12/2026 às 10:00", no horário de Brasília. */
export function formatarQuando(iso: string): string {
  const p = Object.fromEntries(FORMATO.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

/**
 * Campo `datetime-local` do painel ↔ ISO 8601, sempre no horário de Brasília (UTC−03:00 fixo, sem horário de verão
 * desde 2019), independente do fuso do computador de quem usa o painel.
 */
const CAMPO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function dataHoraLocalParaISO(valor: string): string | null | "invalida" {
  const v = valor.trim();
  if (v === "") return null;
  const m = CAMPO.exec(v);
  if (!m) return "invalida";
  const [, ano, mes, dia, hora, minuto] = m.map(Number);
  const utc = new Date(Date.UTC(ano, mes - 1, dia, hora, minuto));
  // Recusa o que o Date "conserta" sozinho (mês 13, dia 40, 25h).
  if (utc.getUTCMonth() !== mes - 1 || utc.getUTCDate() !== dia || utc.getUTCHours() !== hora) return "invalida";
  return `${v}:00-03:00`;
}

const PARTES = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function isoParaDataHoraLocal(iso: string | null): string {
  if (!iso) return "";
  const p = Object.fromEntries(PARTES.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

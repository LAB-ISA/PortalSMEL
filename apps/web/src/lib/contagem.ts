/** Contagem regressiva dos eventos no Calendário. Datas em AAAA-MM-DD, já no dia de Saquarema (America/Sao_Paulo). */

/** Data de hoje em Saquarema (AAAA-MM-DD). */
export function hojeEmSaquarema(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/** Dias inteiros de `de` até `ate` (datas sem hora, então sem erro de fuso nem de horário de verão). */
export function diasEntre(de: string, ate: string) {
  const utc = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((utc(ate) - utc(de)) / 86_400_000);
}

const emDias = (n: number) => (n === 1 ? "amanhã" : `em ${n} dias`);

/**
 * Texto da contagem de um evento a partir das datas de prova dele:
 * antes de começar, "Faltam N dias" ou "Começa amanhã"; no dia de uma prova, "Hoje tem prova";
 * entre provas, "Em andamento · próxima prova em N dias"; depois da última, nada.
 */
export function contagemDoEvento(datas: string[], hoje: string): string | null {
  const ordenadas = [...new Set(datas)].sort();
  if (ordenadas.length === 0) return null;
  const primeira = ordenadas[0];
  const ultima = ordenadas.at(-1)!;
  if (hoje > ultima) return null;
  if (hoje < primeira) {
    const n = diasEntre(hoje, primeira);
    return n === 1 ? "Começa amanhã" : `Faltam ${n} dias`;
  }
  if (ordenadas.includes(hoje)) return "Hoje tem prova";
  const proxima = ordenadas.find((d) => d > hoje)!;
  return `Em andamento · próxima prova ${emDias(diasEntre(hoje, proxima))}`;
}

/** Para o quadro de hoje: a próxima prova do mesmo evento depois de hoje, ou "Última prova do evento". */
export function proximaDepoisDeHoje(datas: string[], hoje: string): string {
  const proxima = [...new Set(datas)].sort().find((d) => d > hoje);
  return proxima ? `Próxima prova ${emDias(diasEntre(hoje, proxima))}` : "Última prova do evento";
}

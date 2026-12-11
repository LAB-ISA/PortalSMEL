const FORMATO_DIA_SP = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Dia de hoje em São Paulo, no formato AAAA-MM-DD. */
export function hojeISO(agora: Date = new Date()): string {
  return FORMATO_DIA_SP.format(agora);
}

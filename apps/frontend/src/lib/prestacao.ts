/** Contas pequenas da tela de prestação de contas (puras, testadas). */

/** "42%" (inteiro); "—" quando não há base. */
export function pct(parte: number, total: number): string {
  if (total <= 0) return "—";
  return `${Math.round((parte / total) * 100)}%`;
}

/** Presença sobre quem teve o check-in registrado (presente ou falta); sem registro não entra na conta. */
export function taxaPresenca(l: { presentes: number; faltas: number }): string {
  return pct(l.presentes, l.presentes + l.faltas);
}

/** Variação em relação à edição anterior: "+25%", "−10%", "igual" ou null quando não há anterior. */
export function variacao(atual: number, anterior: number | undefined): string | null {
  if (anterior === undefined) return null;
  if (anterior === 0) return atual > 0 ? "novo" : null;
  const v = Math.round(((atual - anterior) / anterior) * 100);
  if (v === 0) return "igual";
  return v > 0 ? `+${v}%` : `−${Math.abs(v)}%`;
}

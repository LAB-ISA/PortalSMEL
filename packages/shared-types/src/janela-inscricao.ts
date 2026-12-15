/**
 * Janela de inscrição: a mesma regra na API (que decide) e no site (que só mostra).
 * Datas em ISO 8601; `null` = sem limite daquele lado. O instante exato do início e do fim conta como aberto.
 */
export interface JanelaInscricao {
  /** `false` = fechada à mão no painel, valha a data que valer. */
  inscricoesAbertas: boolean;
  abreEm: string | null;
  fechaEm: string | null;
}

/** Abertura e fechamento do evento inteiro (Dados do evento, no painel). */
export interface JanelaEvento {
  abreEm: string | null;
  fechaEm: string | null;
}

const ms = (iso: string) => new Date(iso).getTime();

function maisTarde(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return ms(a) >= ms(b) ? a : b;
}

function maisCedo(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return ms(a) <= ms(b) ? a : b;
}

/** Junta a janela do evento com a da categoria: abre no início mais tarde e fecha no fim mais cedo. */
export function janelaEfetiva(evento: JanelaEvento, categoria: JanelaInscricao): JanelaInscricao {
  return {
    inscricoesAbertas: categoria.inscricoesAbertas,
    abreEm: maisTarde(evento.abreEm, categoria.abreEm),
    fechaEm: maisCedo(evento.fechaEm, categoria.fechaEm),
  };
}

export function inscricaoAbertaAgora(janela: JanelaInscricao, agora: Date): boolean {
  if (!janela.inscricoesAbertas) return false;
  const t = agora.getTime();
  if (janela.abreEm !== null && t < ms(janela.abreEm)) return false;
  if (janela.fechaEm !== null && t > ms(janela.fechaEm)) return false;
  return true;
}

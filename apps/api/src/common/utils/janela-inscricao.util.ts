export interface JanelaCategoriaInput {
  inscricoesAbertas: boolean;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
}

export function estaComInscricoesEfetivamenteAbertas(
  categoria: JanelaCategoriaInput,
  agora: Date = new Date(),
): boolean {
  if (!categoria.inscricoesAbertas) {
    return false;
  }

  const timestampAgora = agora.getTime();

  if (
    categoria.inscricoesInicio &&
    timestampAgora < categoria.inscricoesInicio.getTime()
  ) {
    return false;
  }

  if (
    categoria.inscricoesFim &&
    timestampAgora > categoria.inscricoesFim.getTime()
  ) {
    return false;
  }

  return true;
}

export function categoriaExigeModoMenorPadrao(
  idadeMaxima: number | null,
): boolean {
  return idadeMaxima !== null && idadeMaxima < 18;
}

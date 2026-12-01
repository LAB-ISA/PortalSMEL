// RN-07: Faixa etária esportiva da categoria usa apenas o ano (ex: quem faz 18 no ano entra no Sub-18)
export function calcularIdadeEsportivaPorAno(
  dataNascimento: Date,
  anoReferencia: number,
): number {
  return anoReferencia - dataNascimento.getUTCFullYear();
}

// RN-07 / RN-08: Menoridade legal (< 18 na abertura das inscrições) e cadastro de User (>= 18) usam aniversário exato em UTC
export function calcularIdadeExataEmData(
  dataNascimento: Date,
  dataReferencia: Date,
): number {
  let idade =
    dataReferencia.getUTCFullYear() - dataNascimento.getUTCFullYear();
  const mesDiff = dataReferencia.getUTCMonth() - dataNascimento.getUTCMonth();

  if (
    mesDiff < 0 ||
    (mesDiff === 0 && dataReferencia.getUTCDate() < dataNascimento.getUTCDate())
  ) {
    idade -= 1;
  }

  return idade;
}

import { inscricaoAbertaAgora, janelaEfetiva, type JanelaInscricao } from '@festival-de-verao/shared-types';

export interface JanelaCategoriaInput {
  inscricoesAbertas: boolean;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
}

/** Abertura e fechamento do evento inteiro (colunas `inscricoes_inicio`/`inscricoes_fim` de `eventos`). */
export interface JanelaEventoInput {
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Categoria aberta agora: a janela dela somada à do evento (regra única do shared-types). */
export function estaComInscricoesEfetivamenteAbertas(
  categoria: JanelaCategoriaInput,
  agora: Date = new Date(),
  evento: JanelaEventoInput = { inscricoesInicio: null, inscricoesFim: null },
): boolean {
  return inscricaoAbertaAgora(janelaEfetivaDe(categoria, evento), agora);
}

/** Janela efetiva da categoria (ISO), já somada à do evento. */
export function janelaEfetivaDe(categoria: JanelaCategoriaInput, evento: JanelaEventoInput): JanelaInscricao {
  return janelaEfetiva(
    { abreEm: iso(evento.inscricoesInicio), fechaEm: iso(evento.inscricoesFim) },
    {
      inscricoesAbertas: categoria.inscricoesAbertas,
      abreEm: iso(categoria.inscricoesInicio),
      fechaEm: iso(categoria.inscricoesFim),
    },
  );
}

export function categoriaExigeModoMenorPadrao(
  idadeMaxima: number | null,
): boolean {
  return idadeMaxima !== null && idadeMaxima < 18;
}

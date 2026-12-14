import { chaveNome, nomeNaClassificacao, type Colocacao } from '@festival-de-verao/shared-types';
import { InscricaoStatus, type Prisma } from '@prisma/client';

/**
 * Liga cada colocado da classificação final à inscrição confirmada da categoria com o mesmo nome de exibição
 * (`nomeNaClassificacao`), sem diferenciar maiúsculas e espaços. É o que alimenta o histórico do atleta.
 *
 * - `preferidos` (`chaveNome(nome) → inscricaoId`, vindo do chaveamento) vale antes da busca por nome.
 * - Nome que aparece em mais de uma inscrição confirmada não é ligado por nome (não dá para saber qual).
 * - Nome de fora da lista fica sem `inscricaoId` (continua aceito no resultado).
 */
export async function ligarClassificacao(
  db: Pick<Prisma.TransactionClient, 'inscricao'>,
  categoriaId: string,
  classificacao: { posicao: number; nome: string }[],
  preferidos: Map<string, string> = new Map(),
): Promise<Colocacao[]> {
  const inscricoes = await db.inscricao.findMany({
    where: { categoriaId, status: InscricaoStatus.CONFIRMADA },
    select: { id: true, nomeEquipe: true, integrantes: { select: { nomeCompleto: true, ordem: true } } },
  });
  const porNome = new Map<string, string | null>();
  for (const i of inscricoes) {
    const k = chaveNome(nomeNaClassificacao(i));
    porNome.set(k, porNome.has(k) ? null : i.id);
  }
  return classificacao.map(({ posicao, nome }) => {
    const k = chaveNome(nome);
    const inscricaoId = preferidos.get(k) ?? porNome.get(k) ?? null;
    return inscricaoId ? { posicao, nome, inscricaoId } : { posicao, nome };
  });
}

/** Participantes do chaveamento que vieram de uma inscrição, pela chave do nome. */
export function preferidosDosParticipantes(
  participantes: { nome: string; inscricaoId: string | null }[],
): Map<string, string> {
  const m = new Map<string, string>();
  for (const p of participantes) if (p.inscricaoId) m.set(chaveNome(p.nome), p.inscricaoId);
  return m;
}

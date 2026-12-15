import {
  chaveNome,
  nomeNaClassificacao,
  nomesUnicos,
  participantesDaEstrutura,
  type Colocacao,
  type EstruturaChave,
} from '@festival-de-verao/shared-types';
import { InscricaoStatus, type Prisma } from '@prisma/client';

/**
 * Liga cada colocado da classificação final à inscrição confirmada da categoria com o mesmo nome de exibição
 * (`nomeNaClassificacao`), sem diferenciar maiúsculas e espaços. É o que alimenta o histórico do atleta.
 *
 * - `preferidos` (`chaveNome(nome) → inscricaoId`: ligações já gravadas e as da chave, `preferidosDoResultado`) vale
 *   antes da busca por nome, desde que a inscrição ainda esteja confirmada na categoria.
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
  const confirmadas = new Set(inscricoes.map((i) => i.id));
  const porNome = new Map<string, string | null>();
  for (const i of inscricoes) {
    const k = chaveNome(nomeNaClassificacao(i));
    porNome.set(k, porNome.has(k) ? null : i.id);
  }
  return classificacao.map(({ posicao, nome }) => {
    const k = chaveNome(nome);
    const preferido = preferidos.get(k);
    const inscricaoId = (preferido && confirmadas.has(preferido) ? preferido : null) ?? porNome.get(k) ?? null;
    return inscricaoId ? { posicao, nome, inscricaoId } : { posicao, nome };
  });
}

/** Ligações já gravadas na classificação (sobrevivem a uma equipe renomeada depois). */
export function preferidosDaClassificacao(classificacao: unknown): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of Array.isArray(classificacao) ? (classificacao as Colocacao[]) : []) {
    if (c.inscricaoId) m.set(chaveNome(c.nome), c.inscricaoId);
  }
  return m;
}

/**
 * Ligações da chave: cada participante que está na chave e veio de uma inscrição, pelo mesmo nome único que a chave
 * põe na classificação (homônimos viram "Lucas Silva (2)", `nomesUnicos`).
 */
export function preferidosDaChave(
  estrutura: EstruturaChave | null,
  participantes: { id: string; nome: string; inscricaoId: string | null }[],
): Map<string, string> {
  const m = new Map<string, string>();
  if (!estrutura) return m;
  const ids = participantesDaEstrutura(estrutura);
  const unicos = nomesUnicos(ids, Object.fromEntries(participantes.map((p) => [p.id, p.nome])));
  const inscricaoDe = new Map(participantes.map((p) => [p.id, p.inscricaoId]));
  for (const id of ids) {
    const inscricaoId = inscricaoDe.get(id);
    if (inscricaoId) m.set(chaveNome(unicos[id]), inscricaoId);
  }
  return m;
}

/** A regra única: ligações gravadas e, por cima, as da chave (a chave sabe por participante). */
export function preferidosDoResultado(
  classificacaoGravada: unknown,
  chave: { estrutura: unknown; participantes: { id: string; nome: string; inscricaoId: string | null }[] } | null,
): Map<string, string> {
  const m = preferidosDaClassificacao(classificacaoGravada);
  if (chave) for (const [k, v] of preferidosDaChave((chave.estrutura as EstruturaChave | null) ?? null, chave.participantes)) m.set(k, v);
  return m;
}

import type { PrismaService } from '../../prisma/prisma.service';

type PrismaTokens = Pick<PrismaService, 'tokenRevogado'>;

/** Token do cabeçalho `Authorization: Bearer ...` (o guard já conferiu a assinatura). */
export function tokenDoCabecalho(cabecalho: string | undefined): string | null {
  const [tipo, token] = (cabecalho ?? '').split(' ');
  return tipo === 'Bearer' && token ? token : null;
}

/**
 * "Sair": guarda o identificador da sessão até a hora em que o token venceria (depois disso ele já não vale mesmo) e
 * aproveita para apagar os que já venceram. Token sem jti (emitido antes desta versão) vence sozinho.
 */
export async function revogarToken(
  prisma: PrismaTokens,
  payload: { jti?: string; exp?: number } | null,
  agora: Date = new Date(),
): Promise<void> {
  if (!payload?.jti || !payload.exp) return;
  const expiraEm = new Date(payload.exp * 1000);
  if (expiraEm <= agora) return;
  await prisma.tokenRevogado.createMany({ data: [{ jti: payload.jti, expiraEm }], skipDuplicates: true });
  await prisma.tokenRevogado.deleteMany({ where: { expiraEm: { lt: agora } } });
}

/** A sessão deste token foi encerrada pelo "Sair"? */
export async function tokenRevogado(prisma: PrismaTokens, jti: string | undefined): Promise<boolean> {
  if (!jti) return false;
  return Boolean(await prisma.tokenRevogado.findUnique({ where: { jti }, select: { jti: true } }));
}

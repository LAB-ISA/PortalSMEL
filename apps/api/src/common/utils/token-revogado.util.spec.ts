import { revogarToken, tokenRevogado } from './token-revogado.util';

const AGORA = new Date('2026-12-15T12:00:00Z');

function prismaFalso(achado: { jti: string } | null = null) {
  return {
    tokenRevogado: {
      findUnique: jest.fn().mockResolvedValue(achado),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

describe('tokens revogados ("Sair" encerra a sessão na API)', () => {
  it('guarda o identificador da sessão até a hora em que ela venceria e apaga os que já venceram', async () => {
    const prisma = prismaFalso();
    const exp = Math.floor(AGORA.getTime() / 1000) + 3600;
    await revogarToken(prisma as never, { jti: 'f0a1', exp }, AGORA);
    expect(prisma.tokenRevogado.createMany).toHaveBeenCalledWith({
      data: [{ jti: 'f0a1', expiraEm: new Date(exp * 1000) }],
      skipDuplicates: true,
    });
    expect(prisma.tokenRevogado.deleteMany).toHaveBeenCalledWith({ where: { expiraEm: { lt: AGORA } } });
  });

  it('token sem identificador (emitido antes desta versão) ou já vencido não grava nada', async () => {
    const prisma = prismaFalso();
    await revogarToken(prisma as never, { exp: 9_999_999_999 }, AGORA);
    await revogarToken(prisma as never, { jti: 'x', exp: Math.floor(AGORA.getTime() / 1000) - 1 }, AGORA);
    expect(prisma.tokenRevogado.createMany).not.toHaveBeenCalled();
  });

  it('confere se a sessão foi encerrada (sem consulta quando o token não tem identificador)', async () => {
    expect(await tokenRevogado(prismaFalso({ jti: 'f0a1' }) as never, 'f0a1')).toBe(true);
    expect(await tokenRevogado(prismaFalso(null) as never, 'f0a1')).toBe(false);
    const prisma = prismaFalso();
    expect(await tokenRevogado(prisma as never, undefined)).toBe(false);
    expect(prisma.tokenRevogado.findUnique).not.toHaveBeenCalled();
  });
});

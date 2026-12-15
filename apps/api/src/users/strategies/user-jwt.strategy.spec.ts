import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { UserJwtPayload, UserJwtStrategy } from './user-jwt.strategy';

describe('UserJwtStrategy', () => {
  let strategy: UserJwtStrategy;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
    },
    tokenRevogado: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'USER_JWT_SECRET') {
        return 'segredo_user_teste_com_mais_de_32_caracteres_ok';
      }
      return undefined;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserJwtStrategy,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    strategy = module.get<UserJwtStrategy>(UserJwtStrategy);
  });

  it('recusa token de sessão encerrada pelo "Sair"', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
      ativo: true,
    });
    mockPrisma.tokenRevogado.findUnique.mockResolvedValueOnce({ jti: 'sessao-1' });
    await expect(
      strategy.validate({ sub: 'user-1', email: 'carlos@email.com', type: 'USER', jti: 'sessao-1' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockPrisma.tokenRevogado.findUnique).toHaveBeenCalledWith({ where: { jti: 'sessao-1' }, select: { jti: true } });
  });

  it('deve aceitar payload válido com type USER e usuário ativo', async () => {
    const user = {
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
      ativo: true,
    };
    mockPrisma.user.findUnique.mockResolvedValueOnce(user);

    const res = await strategy.validate({
      sub: 'user-1',
      email: 'carlos@email.com',
      type: 'USER',
    });

    expect(res).toEqual({
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: user.dataNascimento,
    });
  });

  it('deve rejeitar token de outro contexto (ex: ADMIN) antes mesmo de consultar banco', async () => {
    await expect(
      strategy.validate({
        sub: 'admin-1',
        email: 'admin@saquarema.rj.gov.br',
        type: 'ADMIN',
      } as unknown as UserJwtPayload),
    ).rejects.toThrow(UnauthorizedException);

    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('deve rejeitar quando usuário não existir ou estiver inativo', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(
      strategy.validate({ sub: 'u1', email: 'a@b.com', type: 'USER' }),
    ).rejects.toThrow(UnauthorizedException);

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u2',
      nomeCompleto: 'Inativo',
      email: 'a@b.com',
      dataNascimento: new Date('1990-01-01T00:00:00.000Z'),
      ativo: false,
    });
    await expect(
      strategy.validate({ sub: 'u2', email: 'a@b.com', type: 'USER' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('recusa sessão emitida antes da última redefinição de senha e aceita a emitida depois', async () => {
    const user = {
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
      ativo: true,
      senhaAlteradaEm: new Date('2026-12-08T12:00:00.000Z'),
    };
    const segundos = Math.floor(user.senhaAlteradaEm.getTime() / 1000);
    mockPrisma.user.findUnique.mockResolvedValue(user);

    await expect(
      strategy.validate({ sub: 'user-1', email: user.email, type: 'USER', iat: segundos - 60 }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      strategy.validate({ sub: 'user-1', email: user.email, type: 'USER', iat: segundos + 1 }),
    ).resolves.toMatchObject({ id: 'user-1' });
  });

  it('recusa sessão emitida antes de "sair de todos os aparelhos" e aceita a emitida depois', async () => {
    const user = {
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
      ativo: true,
      senhaAlteradaEm: new Date('2026-12-01T12:00:00.000Z'),
      sessoesEncerradasEm: new Date('2026-12-10T12:00:00.000Z'),
    };
    const segundos = Math.floor(user.sessoesEncerradasEm.getTime() / 1000);
    mockPrisma.user.findUnique.mockResolvedValue(user);

    await expect(
      strategy.validate({ sub: 'user-1', email: user.email, type: 'USER', iat: segundos - 60 }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      strategy.validate({ sub: 'user-1', email: user.email, type: 'USER', iat: segundos + 1 }),
    ).resolves.toMatchObject({ id: 'user-1' });
  });
});

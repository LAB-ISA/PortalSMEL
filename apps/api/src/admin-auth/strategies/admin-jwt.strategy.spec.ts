import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminJwtPayload, AdminJwtStrategy } from './admin-jwt.strategy';

describe('AdminJwtStrategy', () => {
  let strategy: AdminJwtStrategy;

  const mockPrisma = {
    adminUser: {
      findUnique: jest.fn(),
    },
    tokenRevogado: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'ADMIN_JWT_SECRET') {
        return 'segredo_admin_teste_com_mais_de_32_caracteres_ok';
      }
      return undefined;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminJwtStrategy,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    strategy = module.get<AdminJwtStrategy>(AdminJwtStrategy);
  });

  it('aceita payload ADMIN_USER válido e retorna role atual do banco', async () => {
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      nome: 'Administrador Geral',
      email: 'admin@saquarema.rj.gov.br',
      role: AdminRole.ADMIN,
      ativo: true,
    });

    await expect(
      strategy.validate({
        sub: 'admin-1',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        type: 'ADMIN_USER',
      }),
    ).resolves.toEqual({
      id: 'admin-1',
      nome: 'Administrador Geral',
      email: 'admin@saquarema.rj.gov.br',
      role: AdminRole.ADMIN,
    });
  });

  it('recusa token de sessão do painel encerrada pelo "Sair"', async () => {
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      nome: 'Administrador Geral',
      email: 'admin@saquarema.rj.gov.br',
      role: AdminRole.ADMIN,
      ativo: true,
    });
    mockPrisma.tokenRevogado.findUnique.mockResolvedValueOnce({ jti: 'sessao-9' });
    await expect(
      strategy.validate({
        sub: 'admin-1',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        type: 'ADMIN_USER',
        jti: 'sessao-9',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejeita token do contexto USER antes mesmo de consultar admin_users', async () => {
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'samuel@email.com',
        role: AdminRole.ADMIN,
        type: 'USER',
      } as unknown as AdminJwtPayload),
    ).rejects.toThrow(UnauthorizedException);

    expect(mockPrisma.adminUser.findUnique).not.toHaveBeenCalled();
  });

  it('rejeita quando admin não existir ou estiver inativo', async () => {
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    await expect(
      strategy.validate({
        sub: 'gestor-1',
        email: 'g@saq.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
        type: 'ADMIN_USER',
      }),
    ).rejects.toThrow(UnauthorizedException);

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'gestor-2',
      nome: 'Gestor Inativo',
      email: 'g@saq.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      ativo: false,
    });
    await expect(
      strategy.validate({
        sub: 'gestor-2',
        email: 'g@saq.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
        type: 'ADMIN_USER',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('recusa sessão emitida antes da última troca de senha e aceita a emitida depois', async () => {
    const trocaEm = new Date('2026-12-08T12:00:00Z');
    const admin = {
      id: 'gestor-1',
      nome: 'Gestor',
      email: 'g@saq.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      ativo: true,
      senhaAlteradaEm: trocaEm,
    };
    const payload = {
      sub: 'gestor-1',
      email: 'g@saq.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      type: 'ADMIN_USER' as const,
    };
    const segundos = Math.floor(trocaEm.getTime() / 1000);

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(admin);
    await expect(
      strategy.validate({ ...payload, iat: segundos - 60 }),
    ).rejects.toThrow('Sessão encerrada. Entre de novo.');

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(admin);
    await expect(
      strategy.validate({ ...payload, iat: segundos + 60 }),
    ).resolves.toMatchObject({ id: 'gestor-1' });
  });

  it('recusa sessão emitida antes de "sair de todos os aparelhos", mesmo sem troca de senha', async () => {
    const encerradasEm = new Date('2026-12-10T12:00:00Z');
    const admin = {
      id: 'gestor-1',
      nome: 'Gestor',
      email: 'g@saq.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      ativo: true,
      senhaAlteradaEm: null,
      sessoesEncerradasEm: encerradasEm,
    };
    const payload = {
      sub: 'gestor-1',
      email: 'g@saq.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      type: 'ADMIN_USER' as const,
    };
    const segundos = Math.floor(encerradasEm.getTime() / 1000);

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(admin);
    await expect(strategy.validate({ ...payload, iat: segundos - 60 })).rejects.toThrow('Sessão encerrada. Entre de novo.');

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(admin);
    await expect(strategy.validate({ ...payload, iat: segundos + 60 })).resolves.toMatchObject({ id: 'gestor-1' });
  });
});

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AdminBootstrapService } from './admin-bootstrap.service';

describe('AdminBootstrapService', () => {
  const mockPrisma = {
    adminUser: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  let configValues: Record<string, string | undefined>;

  const mockConfigService = {
    get: jest.fn((key: string) => configValues[key]),
  };

  let service: AdminBootstrapService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(null);
    configValues = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminBootstrapService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AdminBootstrapService>(AdminBootstrapService);
  });

  it('sincroniza o Admin Geral com role ADMIN, nome opcional da .env e senha bcrypt', async () => {
    configValues = {
      ADMIN_INITIAL_NAME: '  Admin Geral Saquarema  ',
      ADMIN_INITIAL_EMAIL: '  Admin@Saquarema.RJ.gov.br ',
      ADMIN_INITIAL_PASSWORD: 'SenhaAdminSuperForte123',
      NODE_ENV: 'development',
    };
    mockPrisma.adminUser.upsert.mockResolvedValueOnce({});

    await service.onModuleInit();

    expect(mockPrisma.adminUser.upsert).toHaveBeenCalledTimes(1);
    const args = mockPrisma.adminUser.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ email: 'admin@saquarema.rj.gov.br' });
    expect(args.update.nome).toBe('Admin Geral Saquarema');
    expect(args.create.nome).toBe('Admin Geral Saquarema');
    expect(args.update.role).toBe(AdminRole.ADMIN);
    expect(args.update.ativo).toBe(true);
    // A senha do admin geral é a do .env: nunca fica com troca obrigatória (nem se a conta era de gestor).
    expect(args.update.deveTrocarSenha).toBe(false);
    expect(args.create.deveTrocarSenha).toBe(false);
    expect(
      await bcrypt.compare('SenhaAdminSuperForte123', args.update.passwordHash),
    ).toBe(true);
  });

  it('marca a troca de senha (encerra sessões antigas) só quando a senha do .env mudou', async () => {
    configValues = {
      ADMIN_INITIAL_EMAIL: 'admin@email.com',
      ADMIN_INITIAL_PASSWORD: 'SenhaAdminSuperForte123',
      NODE_ENV: 'development',
    };
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      passwordHash: await bcrypt.hash('SenhaAdminSuperForte123', 4),
    });
    await service.onModuleInit();
    expect(
      mockPrisma.adminUser.upsert.mock.calls[0][0].update.senhaAlteradaEm,
    ).toBeUndefined();

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      passwordHash: await bcrypt.hash('SenhaAntiga123', 4),
    });
    await service.onModuleInit();
    expect(
      mockPrisma.adminUser.upsert.mock.calls[1][0].update.senhaAlteradaEm,
    ).toBeInstanceOf(Date);
  });

  it('usa nome padrão na criação quando ADMIN_INITIAL_NAME não estiver definido', async () => {
    configValues = {
      ADMIN_INITIAL_EMAIL: 'admin@email.com',
      ADMIN_INITIAL_PASSWORD: 'SenhaAdminSuperForte123',
      NODE_ENV: 'development',
    };
    mockPrisma.adminUser.upsert.mockResolvedValueOnce({});

    await service.onModuleInit();

    const args = mockPrisma.adminUser.upsert.mock.calls[0][0];
    expect(args.update.nome).toBeUndefined();
    expect(args.create.nome).toBe('Administrador Festival de Verão');
  });

  it('ignora com aviso em desenvolvimento e lança erro em produção quando senha inicial faltar', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    configValues = { NODE_ENV: 'development', ADMIN_INITIAL_PASSWORD: '' };
    await expect(service.onModuleInit()).resolves.toBeUndefined();
    expect(mockPrisma.adminUser.upsert).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();

    configValues = { NODE_ENV: 'production', ADMIN_INITIAL_PASSWORD: '123' };
    await expect(service.onModuleInit()).rejects.toThrow(
      'ADMIN_INITIAL_PASSWORD obrigatório',
    );
  });

  it('em produção exige 16 caracteres ou mais na senha do Admin Geral', async () => {
    configValues = { NODE_ENV: 'production', ADMIN_INITIAL_EMAIL: 'admin@x.gov.br', ADMIN_INITIAL_PASSWORD: 'Senha12345abcde' };
    await expect(service.onModuleInit()).rejects.toThrow('no mínimo 16 caracteres');
    expect(mockPrisma.adminUser.upsert).not.toHaveBeenCalled();
  });

  it('em produção recusa a senha de exemplo do .env.example', async () => {
    configValues = { NODE_ENV: 'production', ADMIN_INITIAL_EMAIL: 'admin@x.gov.br', ADMIN_INITIAL_PASSWORD: 'change-me-123456' };
    await expect(service.onModuleInit()).rejects.toThrow('exemplo');
    expect(mockPrisma.adminUser.upsert).not.toHaveBeenCalled();
  });

  it('bloqueia bootstrap quando ADMIN_INITIAL_EMAIL já pertence a um cidadão', async () => {
    const errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1' });
    configValues = {
      ADMIN_INITIAL_EMAIL: 'cidadao@email.com',
      ADMIN_INITIAL_PASSWORD: 'SenhaAdminSuperForte123',
      NODE_ENV: 'development',
    };

    await expect(service.onModuleInit()).resolves.toBeUndefined();
    expect(mockPrisma.adminUser.upsert).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1' });
    configValues = {
      ADMIN_INITIAL_EMAIL: 'cidadao@email.com',
      ADMIN_INITIAL_PASSWORD: 'SenhaAdminSuperForte123',
      NODE_ENV: 'production',
    };

    await expect(service.onModuleInit()).rejects.toThrow(
      'ADMIN_INITIAL_EMAIL já está em uso por uma conta de cidadão',
    );
    expect(mockPrisma.adminUser.upsert).not.toHaveBeenCalled();
  });
});

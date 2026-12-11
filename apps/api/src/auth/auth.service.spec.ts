import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CODIGO_EMAIL_NAO_CONFIRMADO } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AdminAuthService } from '../admin-auth/admin-auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual('bcryptjs');
  return {
    ...actual,
    compare: jest.fn((...args: unknown[]) => actual.compare(...args)),
  };
});

describe('AuthService', () => {
  let service: AuthService;

  const mockPrisma = {
    adminUser: { findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
  };

  const mockAdminAuthService = {
    conferirSenha: jest.fn((_conta: unknown, senhaValida: boolean) =>
      senhaValida
        ? Promise.resolve()
        : Promise.reject(new UnauthorizedException('E-mail ou senha inválidos.')),
    ),
    gerarRespostaAutenticacao: jest.fn((admin) => ({
      accessToken: 'admin.jwt.token',
      admin,
    })),
  };

  const mockUsersService = {
    conferirSenha: jest.fn((_conta: unknown, senhaValida: boolean) =>
      senhaValida
        ? Promise.resolve()
        : Promise.reject(new UnauthorizedException('E-mail ou senha inválidos.')),
    ),
    gerarRespostaAutenticacao: jest.fn((user) => ({
      accessToken: 'user.jwt.token',
      user: {
        id: user.id,
        nomeCompleto: user.nomeCompleto,
        cpf: user.cpf,
        email: user.email,
        dataNascimento: user.dataNascimento.toISOString().slice(0, 10),
        telefone: user.telefone,
        cidade: user.cidade,
        genero: user.genero,
      },
    })),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AdminAuthService, useValue: mockAdminAuthService },
        { provide: UsersService, useValue: mockUsersService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('autentica membro da organização e retorna tipo admin com JWT administrativo', async () => {
    const passwordHash = await bcrypt.hash('SenhaAdmin123', 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      nome: 'Carla Coordenação',
      email: 'admin@saquarema.rj.gov.br',
      role: AdminRole.ADMIN,
      passwordHash,
      ativo: true,
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    const res = await service.login({
      email: '  ADMIN@saquarema.rj.gov.br ',
      senha: 'SenhaAdmin123',
    });

    expect(res).toEqual({
      tipo: 'admin',
      accessToken: 'admin.jwt.token',
      admin: {
        id: 'admin-1',
        nome: 'Carla Coordenação',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
      },
    });
    expect(mockAdminAuthService.gerarRespostaAutenticacao).toHaveBeenCalledTimes(1);
    expect(mockUsersService.gerarRespostaAutenticacao).not.toHaveBeenCalled();
  });

  it('autentica cidadão com e-mail confirmado e retorna tipo usuario', async () => {
    const passwordHash = await bcrypt.hash('SenhaCidadao123', 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'user-1',
      nomeCompleto: 'Marina Costa',
      cpf: '52998224725',
      email: 'marina@email.com',
      dataNascimento: new Date('1996-03-14T00:00:00.000Z'),
      telefone: '22998765432',
      cidade: 'Saquarema',
      genero: 'FEMININO',
      passwordHash,
      ativo: true,
      emailConfirmadoEm: new Date(),
    });

    const res = await service.login({
      email: 'marina@email.com',
      senha: 'SenhaCidadao123',
    });

    expect(res.tipo).toBe('usuario');
    expect(res.accessToken).toBe('user.jwt.token');
    expect(mockUsersService.gerarRespostaAutenticacao).toHaveBeenCalledTimes(1);
  });

  it('retorna 403 EMAIL_NAO_CONFIRMADO apenas para cidadão com senha certa; senha errada retorna 401 genérico', async () => {
    const passwordHash = await bcrypt.hash('SenhaCerta123', 10);
    const usuarioNaoConfirmado = {
      id: 'user-2',
      nomeCompleto: 'João Silva',
      cpf: '12345678909',
      email: 'joao@email.com',
      dataNascimento: new Date('1995-01-01T00:00:00.000Z'),
      telefone: null,
      cidade: null,
      genero: null,
      passwordHash,
      ativo: true,
      emailConfirmadoEm: null,
    };

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce(usuarioNaoConfirmado);

    await expect(
      service.login({ email: 'joao@email.com', senha: 'SenhaErrada' }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce(usuarioNaoConfirmado);

    try {
      await service.login({ email: 'joao@email.com', senha: 'SenhaCerta123' });
      fail('Deveria lançar ForbiddenException');
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as ForbiddenException).getResponse()).toMatchObject({
        codigo: CODIGO_EMAIL_NAO_CONFIRMADO,
      });
    }
  });

  it('retorna mesma mensagem genérica e executa bcrypt.compare com dummy hash quando conta não existe ou está inativa', async () => {
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login({ email: 'inexistente@email.com', senha: 'qualquer' }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
    expect(bcrypt.compare).toHaveBeenCalledTimes(1);

    const passwordHash = await bcrypt.hash('SenhaAdmin123', 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'admin-off',
      nome: 'Inativo',
      email: 'inativo@saquarema.rj.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      passwordHash,
      ativo: false,
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login({
        email: 'inativo@saquarema.rj.gov.br',
        senha: 'SenhaAdmin123',
      }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
  });
});

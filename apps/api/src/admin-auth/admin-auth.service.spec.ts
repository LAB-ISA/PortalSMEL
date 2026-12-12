import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthService } from './admin-auth.service';

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual('bcryptjs');
  return {
    ...actual,
    hash: jest.fn((...args: unknown[]) => actual.hash(...args)),
    compare: jest.fn((...args: unknown[]) => actual.compare(...args)),
  };
});

describe('AdminAuthService', () => {
  let service: AdminAuthService;

  const mockPrisma = {
    adminUser: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({ tentativasLogin: 1 }),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockJwtService = {
    sign: jest.fn(() => 'admin.jwt.mock'),
  };

  const mockConfigService = {
    get: jest.fn((key: string) =>
      key === 'ADMIN_INITIAL_EMAIL' ? 'admin@saquarema.rj.gov.br' : undefined,
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminAuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AdminAuthService>(AdminAuthService);
  });

  describe('login', () => {
    it('conta do painel bloqueada por tentativas responde 429 mesmo com a senha certa', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        nome: 'Admin',
        email: 'admin@email.com',
        role: 'ADMIN',
        passwordHash: await bcrypt.hash('SenhaAdmin123', 4),
        ativo: true,
        tentativasLogin: 0,
        loginBloqueadoAte: new Date(Date.now() + 5 * 60_000),
      });
      await expect(
        service.login({ email: 'admin@email.com', senha: 'SenhaAdmin123' }),
      ).rejects.toMatchObject({ status: 429 });
    });

    it('autentica administrador ativo e assina JWT com type ADMIN_USER sem vazar passwordHash', async () => {
      const hash = await bcrypt.hash('SenhaAdmin123', 10);
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        nome: 'Administrador Festival de Verão',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        passwordHash: hash,
        ativo: true,
        deveTrocarSenha: false,
      });

      const res = await service.login({
        email: '  ADMIN@saquarema.rj.gov.br ',
        senha: 'SenhaAdmin123',
      });

      expect(res.accessToken).toBe('admin.jwt.mock');
      expect(res.admin).toEqual({
        id: 'admin-1',
        nome: 'Administrador Festival de Verão',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        deveTrocarSenha: false,
      });
      expect(
        (res.admin as unknown as Record<string, unknown>).passwordHash,
      ).toBeUndefined();
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: 'admin-1',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        type: 'ADMIN_USER',
      });
    });

    it('executa bcrypt.compare em tempo constante e devolve mensagem única para conta inexistente, inativa ou senha errada', async () => {
      const hash = await bcrypt.hash('SenhaAdmin123', 10);
      (bcrypt.compare as jest.Mock).mockClear();

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.login({ email: 'nao@saq.gov.br', senha: '123' }),
      ).rejects.toThrow('E-mail ou senha inválidos.');
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'gestor-1',
        nome: 'Inativo',
        email: 'inativo@saq.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
        passwordHash: hash,
        ativo: false,
      });
      await expect(
        service.login({ email: 'inativo@saq.gov.br', senha: 'SenhaAdmin123' }),
      ).rejects.toThrow('E-mail ou senha inválidos.');

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        nome: 'Admin',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
        passwordHash: hash,
        ativo: true,
      });
      await expect(
        service.login({
          email: 'admin@saquarema.rj.gov.br',
          senha: 'Errada',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('gestores', () => {
    it('cria gestor forçando role GESTOR_MODALIDADE e ativo true', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
      mockPrisma.adminUser.create.mockImplementationOnce(async ({ data }) => ({
        id: 'gestor-1',
        nome: data.nome,
        email: data.email,
        role: data.role,
        ativo: data.ativo,
        createdAt: new Date(),
        updatedAt: new Date(),
        modalidadesCoordenadas: [],
      }));

      const res = await service.criarGestor({
        nome: '  Ernane Coordenador  ',
        email: 'Ernane@Saquarema.rj.gov.br',
        senha: 'GestorForte123',
      });

      expect(res.role).toBe(AdminRole.GESTOR_MODALIDADE);
      expect(res.ativo).toBe(true);
      const args = mockPrisma.adminUser.create.mock.calls[0][0];
      expect(args.data.role).toBe(AdminRole.GESTOR_MODALIDADE);
      expect(
        await bcrypt.compare('GestorForte123', args.data.passwordHash),
      ).toBe(true);
      // A senha foi definida pela administração: o gestor troca no primeiro acesso.
      expect(args.data.deveTrocarSenha).toBe(true);
    });

    it('rejeita criação de gestor com e-mail duplicado ou nome em branco', async () => {
      await expect(
        service.criarGestor({
          nome: '   ',
          email: 'g@saq.gov.br',
          senha: 'GestorForte123',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({ id: 'g1' });
      await expect(
        service.criarGestor({
          nome: 'Gestor Teste',
          email: 'g@saq.gov.br',
          senha: 'GestorForte123',
        }),
      ).rejects.toThrow(ConflictException);

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1' });
      await expect(
        service.criarGestor({
          nome: 'Gestor Com Email De Cidadao',
          email: 'cidadao@email.com',
          senha: 'GestorForte123',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('lista apenas usuários com role GESTOR_MODALIDADE ordenados por nome', async () => {
      mockPrisma.adminUser.findMany.mockResolvedValueOnce([]);

      await expect(service.listarGestores()).resolves.toEqual([]);
      expect(mockPrisma.adminUser.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { role: AdminRole.GESTOR_MODALIDADE },
          orderBy: { nome: 'asc' },
        }),
      );
    });

    it('bloqueia edição ou desativação do Admin Geral bootstrap e atualiza gestor comum', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.atualizarGestor('inexistente', { ativo: false }),
      ).rejects.toThrow(NotFoundException);

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'admin-bootstrap',
        email: 'admin@saquarema.rj.gov.br',
        role: AdminRole.ADMIN,
      });
      await expect(
        service.atualizarGestor('admin-bootstrap', { ativo: false }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.adminUser.update).not.toHaveBeenCalled();

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'gestor-1',
        email: 'ernane@saquarema.rj.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
      });
      mockPrisma.adminUser.update.mockResolvedValueOnce({
        id: 'gestor-1',
        nome: 'Ernane Atualizado',
        email: 'ernane@saquarema.rj.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
        ativo: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        modalidadesCoordenadas: [],
      });

      const atualizado = await service.atualizarGestor('gestor-1', {
        nome: 'Ernane Atualizado',
        ativo: false,
        senha: 'NovaSenhaGestor123',
      });

      expect(atualizado.nome).toBe('Ernane Atualizado');
      expect(atualizado.ativo).toBe(false);
      const updateData = mockPrisma.adminUser.update.mock.calls[0][0].data;
      expect(
        await bcrypt.compare('NovaSenhaGestor123', updateData.passwordHash),
      ).toBe(true);
      // Senha nova encerra as sessões abertas do gestor e obriga a trocar no próximo acesso.
      expect(updateData.senhaAlteradaEm).toBeInstanceOf(Date);
      expect(updateData.deveTrocarSenha).toBe(true);
    });

    it('editar só o nome do gestor não obriga a trocar a senha', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'gestor-1',
        email: 'ernane@saquarema.rj.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
      });
      mockPrisma.adminUser.update.mockResolvedValueOnce({ id: 'gestor-1' });
      await service.atualizarGestor('gestor-1', { nome: 'Ernane Souza' });
      expect(mockPrisma.adminUser.update.mock.calls[0][0].data).toEqual({ nome: 'Ernane Souza' });
    });
  });

  describe('trocar a própria senha', () => {
    const conta = async (over: Record<string, unknown> = {}) => ({
      id: 'gestor-1',
      nome: 'Ernane',
      email: 'ernane@saquarema.rj.gov.br',
      role: AdminRole.GESTOR_MODALIDADE,
      ativo: true,
      passwordHash: await bcrypt.hash('Provisoria123', 4),
      deveTrocarSenha: true,
      ...over,
    });

    it('perfil informa se a pessoa precisa trocar a senha', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(await conta());
      await expect(service.buscarPerfil('gestor-1')).resolves.toEqual({
        id: 'gestor-1',
        nome: 'Ernane',
        email: 'ernane@saquarema.rj.gov.br',
        role: AdminRole.GESTOR_MODALIDADE,
        deveTrocarSenha: true,
      });
    });

    it('troca, tira a obrigação, encerra as outras sessões e devolve um token novo', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(await conta());
      mockPrisma.adminUser.update.mockResolvedValueOnce({});
      const res = await service.trocarSenha('gestor-1', { senhaAtual: 'Provisoria123', novaSenha: 'MinhaSenhaNova9' });
      const data = mockPrisma.adminUser.update.mock.calls[0][0].data;
      expect(await bcrypt.compare('MinhaSenhaNova9', data.passwordHash)).toBe(true);
      expect(data.deveTrocarSenha).toBe(false);
      expect(data.senhaAlteradaEm).toBeInstanceOf(Date);
      expect(res).toEqual({
        accessToken: 'admin.jwt.mock',
        admin: { id: 'gestor-1', nome: 'Ernane', email: 'ernane@saquarema.rj.gov.br', role: AdminRole.GESTOR_MODALIDADE, deveTrocarSenha: false },
      });
    });

    it('senha atual errada é recusada sem trocar nada (400, para não derrubar a sessão)', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(await conta());
      await expect(
        service.trocarSenha('gestor-1', { senhaAtual: 'Errada123', novaSenha: 'MinhaSenhaNova9' }),
      ).rejects.toThrow(new BadRequestException('A senha atual não confere.'));
      expect(mockPrisma.adminUser.update).not.toHaveBeenCalled();
    });

    it('a senha nova precisa ser diferente da atual', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(await conta());
      await expect(
        service.trocarSenha('gestor-1', { senhaAtual: 'Provisoria123', novaSenha: 'Provisoria123' }),
      ).rejects.toThrow(new BadRequestException('A senha nova precisa ser diferente da atual.'));
      expect(mockPrisma.adminUser.update).not.toHaveBeenCalled();
    });

    it('conta desativada não troca', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(await conta({ ativo: false }));
      await expect(
        service.trocarSenha('gestor-1', { senhaAtual: 'Provisoria123', novaSenha: 'MinhaSenhaNova9' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('sair de todos os aparelhos', () => {
    it('marca a data: tokens emitidos antes deixam de valer', async () => {
      mockPrisma.adminUser.update.mockResolvedValueOnce({});
      await service.sairDeTodos('admin-1');
      expect(mockPrisma.adminUser.update).toHaveBeenCalledWith({
        where: { id: 'admin-1' },
        data: { sessoesEncerradasEm: expect.any(Date) },
      });
    });
  });
});

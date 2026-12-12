import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { CODIGO_EMAIL_NAO_CONFIRMADO } from "@festival-de-verao/shared-types";
import { AdminRole } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { AdminAuthService } from "../admin-auth/admin-auth.service";
import { CodigoPainelService } from "../admin-auth/codigo-painel.service";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { AuthService } from "./auth.service";

jest.mock("bcryptjs", () => {
  const actual = jest.requireActual("bcryptjs");
  return {
    ...actual,
    compare: jest.fn((...args: unknown[]) => actual.compare(...args)),
  };
});

describe("AuthService", () => {
  let service: AuthService;

  const mockCodigoPainel = {
    codigoDesligado: jest.fn(() => false),
    aparelhoValido: jest.fn(),
    criarDesafio: jest.fn(),
    conferirCodigo: jest.fn(),
    reenviar: jest.fn(),
    criarAparelho: jest.fn(),
  };

  const mockPrisma = {
    adminUser: { findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
  };

  const mockAdminAuthService = {
    conferirSenha: jest.fn((_conta: unknown, senhaValida: boolean) =>
      senhaValida
        ? Promise.resolve()
        : Promise.reject(
            new UnauthorizedException("E-mail ou senha inválidos."),
          ),
    ),
    gerarRespostaAutenticacao: jest.fn((admin) => ({
      accessToken: "admin.jwt.token",
      admin,
    })),
  };

  const mockUsersService = {
    conferirSenha: jest.fn((_conta: unknown, senhaValida: boolean) =>
      senhaValida
        ? Promise.resolve()
        : Promise.reject(
            new UnauthorizedException("E-mail ou senha inválidos."),
          ),
    ),
    gerarRespostaAutenticacao: jest.fn((user) => ({
      accessToken: "user.jwt.token",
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
    mockCodigoPainel.codigoDesligado.mockReturnValue(false);
    mockCodigoPainel.aparelhoValido.mockResolvedValue(false);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AdminAuthService, useValue: mockAdminAuthService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: CodigoPainelService, useValue: mockCodigoPainel },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it("membro da organização num aparelho lembrado: entra direto, com JWT administrativo", async () => {
    mockCodigoPainel.aparelhoValido.mockResolvedValueOnce(true);
    const passwordHash = await bcrypt.hash("SenhaAdmin123", 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: "admin-1",
      nome: "Carla Coordenação",
      email: "admin@saquarema.rj.gov.br",
      role: AdminRole.ADMIN,
      passwordHash,
      ativo: true,
      senhaAlteradaEm: null,
      sessoesEncerradasEm: null,
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    const res = await service.login({
      email: "  ADMIN@saquarema.rj.gov.br ",
      senha: "SenhaAdmin123",
      aparelho: "token-do-aparelho",
    });
    expect(mockCodigoPainel.aparelhoValido).toHaveBeenCalledWith(
      "admin-1",
      "token-do-aparelho",
      {
        senhaAlteradaEm: null,
        sessoesEncerradasEm: null,
      },
    );

    expect(res).toEqual({
      tipo: "admin",
      accessToken: "admin.jwt.token",
      admin: {
        id: "admin-1",
        nome: "Carla Coordenação",
        email: "admin@saquarema.rj.gov.br",
        role: AdminRole.ADMIN,
      },
    });
    expect(
      mockAdminAuthService.gerarRespostaAutenticacao,
    ).toHaveBeenCalledTimes(1);
    expect(mockUsersService.gerarRespostaAutenticacao).not.toHaveBeenCalled();
  });

  it("autentica cidadão com e-mail confirmado e retorna tipo usuario", async () => {
    const passwordHash = await bcrypt.hash("SenhaCidadao123", 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user-1",
      nomeCompleto: "Marina Costa",
      cpf: "52998224725",
      email: "marina@email.com",
      dataNascimento: new Date("1996-03-14T00:00:00.000Z"),
      telefone: "22998765432",
      cidade: "Saquarema",
      genero: "FEMININO",
      passwordHash,
      ativo: true,
      emailConfirmadoEm: new Date(),
    });

    const res = await service.login({
      email: "marina@email.com",
      senha: "SenhaCidadao123",
    });

    expect(res).toMatchObject({
      tipo: "usuario",
      accessToken: "user.jwt.token",
    });
    expect(mockUsersService.gerarRespostaAutenticacao).toHaveBeenCalledTimes(1);
  });

  it("retorna 403 EMAIL_NAO_CONFIRMADO apenas para cidadão com senha certa; senha errada retorna 401 genérico", async () => {
    const passwordHash = await bcrypt.hash("SenhaCerta123", 10);
    const usuarioNaoConfirmado = {
      id: "user-2",
      nomeCompleto: "João Silva",
      cpf: "12345678909",
      email: "joao@email.com",
      dataNascimento: new Date("1995-01-01T00:00:00.000Z"),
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
      service.login({ email: "joao@email.com", senha: "SenhaErrada" }),
    ).rejects.toThrow(new UnauthorizedException("E-mail ou senha inválidos."));

    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce(usuarioNaoConfirmado);

    try {
      await service.login({ email: "joao@email.com", senha: "SenhaCerta123" });
      fail("Deveria lançar ForbiddenException");
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as ForbiddenException).getResponse()).toMatchObject({
        codigo: CODIGO_EMAIL_NAO_CONFIRMADO,
      });
    }
  });

  it("retorna mesma mensagem genérica e executa bcrypt.compare com dummy hash quando conta não existe ou está inativa", async () => {
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login({ email: "inexistente@email.com", senha: "qualquer" }),
    ).rejects.toThrow(new UnauthorizedException("E-mail ou senha inválidos."));
    expect(bcrypt.compare).toHaveBeenCalledTimes(1);

    const passwordHash = await bcrypt.hash("SenhaAdmin123", 10);
    mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
      id: "admin-off",
      nome: "Inativo",
      email: "inativo@saquarema.rj.gov.br",
      role: AdminRole.GESTOR_MODALIDADE,
      passwordHash,
      ativo: false,
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.login({
        email: "inativo@saquarema.rj.gov.br",
        senha: "SenhaAdmin123",
      }),
    ).rejects.toThrow(new UnauthorizedException("E-mail ou senha inválidos."));
  });

  describe("código por e-mail no painel", () => {
    async function adminComSenha(extra: Record<string, unknown> = {}) {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: "admin-1",
        nome: "Carla Coordenação",
        email: "carla@saquarema.rj.gov.br",
        role: AdminRole.ADMIN,
        passwordHash: await bcrypt.hash("SenhaAdmin123", 4),
        ativo: true,
        senhaAlteradaEm: new Date("2026-12-01T00:00:00Z"),
        sessoesEncerradasEm: null,
        ...extra,
      });
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    }

    it("sem aparelho lembrado: manda o código e devolve o desafio, sem token", async () => {
      await adminComSenha();
      mockCodigoPainel.criarDesafio.mockResolvedValueOnce({
        desafio: "d-1",
        emailMascarado: "ca***@saquarema.rj.gov.br",
      });
      const res = await service.login({
        email: "carla@saquarema.rj.gov.br",
        senha: "SenhaAdmin123",
      });
      expect(res).toEqual({
        tipo: "codigo",
        desafio: "d-1",
        emailMascarado: "ca***@saquarema.rj.gov.br",
      });
      expect(mockCodigoPainel.criarDesafio).toHaveBeenCalledWith({
        id: "admin-1",
        nome: "Carla Coordenação",
        email: "carla@saquarema.rj.gov.br",
      });
      expect(mockCodigoPainel.aparelhoValido).toHaveBeenCalledWith(
        "admin-1",
        undefined,
        {
          senhaAlteradaEm: new Date("2026-12-01T00:00:00Z"),
          sessoesEncerradasEm: null,
        },
      );
      expect(
        mockAdminAuthService.gerarRespostaAutenticacao,
      ).not.toHaveBeenCalled();
    });

    it("com o código desligado (emergência): entra direto, sem desafio", async () => {
      await adminComSenha();
      mockCodigoPainel.codigoDesligado.mockReturnValue(true);
      const res = await service.login({
        email: "carla@saquarema.rj.gov.br",
        senha: "SenhaAdmin123",
      });
      expect(res).toMatchObject({
        tipo: "admin",
        accessToken: "admin.jwt.token",
      });
      expect(mockCodigoPainel.criarDesafio).not.toHaveBeenCalled();
    });

    it("senha errada: 401 de sempre, sem mandar código", async () => {
      await adminComSenha();
      await expect(
        service.login({
          email: "carla@saquarema.rj.gov.br",
          senha: "Errada123",
        }),
      ).rejects.toThrow("E-mail ou senha inválidos.");
      expect(mockCodigoPainel.criarDesafio).not.toHaveBeenCalled();
    });

    it("confirmarCodigo certo: token da pessoa do desafio e um aparelho novo", async () => {
      mockCodigoPainel.conferirCodigo.mockResolvedValueOnce({
        adminId: "admin-1",
        criadoEm: new Date(),
      });
      mockCodigoPainel.criarAparelho.mockResolvedValueOnce("aparelho-novo");
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: "admin-1",
        nome: "Carla Coordenação",
        email: "carla@saquarema.rj.gov.br",
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
      });
      const res = await service.confirmarCodigo({
        desafio: "d-1",
        codigo: "123456",
      });
      expect(mockCodigoPainel.conferirCodigo).toHaveBeenCalledWith(
        "d-1",
        "123456",
      );
      expect(mockPrisma.adminUser.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "admin-1" } }),
      );
      expect(res).toMatchObject({
        tipo: "admin",
        accessToken: "admin.jwt.token",
        aparelho: "aparelho-novo",
      });
    });

    it("confirmarCodigo com a pessoa desativada no meio do caminho: não entra", async () => {
      mockCodigoPainel.conferirCodigo.mockResolvedValueOnce({
        adminId: "admin-1",
        criadoEm: new Date(),
      });
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: "admin-1",
        nome: "Carla",
        email: "carla@saquarema.rj.gov.br",
        role: AdminRole.ADMIN,
        ativo: false,
        deveTrocarSenha: false,
      });
      await expect(
        service.confirmarCodigo({ desafio: "d-1", codigo: "123456" }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockCodigoPainel.criarAparelho).not.toHaveBeenCalled();
    });

    it('confirmarCodigo depois de a senha ser trocada (ou de "sair de todos") no meio do caminho: não entra', async () => {
      const criadoEm = new Date("2026-12-12T10:00:00Z");
      for (const marco of [
        { senhaAlteradaEm: new Date("2026-12-12T10:03:00Z") },
        { sessoesEncerradasEm: new Date("2026-12-12T10:03:00Z") },
      ]) {
        mockCodigoPainel.conferirCodigo.mockResolvedValueOnce({
          adminId: "admin-1",
          criadoEm,
        });
        mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
          id: "admin-1",
          nome: "Carla",
          email: "carla@saquarema.rj.gov.br",
          role: AdminRole.ADMIN,
          ativo: true,
          deveTrocarSenha: false,
          senhaAlteradaEm: null,
          sessoesEncerradasEm: null,
          ...marco,
        });
        await expect(
          service.confirmarCodigo({ desafio: "d-1", codigo: "123456" }),
        ).rejects.toThrow(UnauthorizedException);
      }
      expect(mockCodigoPainel.criarAparelho).not.toHaveBeenCalled();
    });

    it("confirmarCodigo com a senha trocada antes do login: entra normalmente", async () => {
      mockCodigoPainel.conferirCodigo.mockResolvedValueOnce({
        adminId: "admin-1",
        criadoEm: new Date("2026-12-12T10:00:00Z"),
      });
      mockCodigoPainel.criarAparelho.mockResolvedValueOnce("aparelho-novo");
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: "admin-1",
        nome: "Carla",
        email: "carla@saquarema.rj.gov.br",
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
        senhaAlteradaEm: new Date("2026-12-01T10:00:00Z"),
        sessoesEncerradasEm: null,
      });
      await expect(
        service.confirmarCodigo({ desafio: "d-1", codigo: "123456" }),
      ).resolves.toMatchObject({ tipo: "admin" });
    });

    it("reenviarCodigo repassa para o serviço do código", async () => {
      mockCodigoPainel.reenviar.mockResolvedValueOnce({
        emailMascarado: "ca***@saquarema.rj.gov.br",
      });
      await expect(service.reenviarCodigo({ desafio: "d-1" })).resolves.toEqual(
        { emailMascarado: "ca***@saquarema.rj.gov.br" },
      );
    });
  });
});

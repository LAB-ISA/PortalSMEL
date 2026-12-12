import {
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CODIGO_PAINEL_VENCIDO } from "@festival-de-verao/shared-types";
import * as crypto from "crypto";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { CodigoPainelService } from "./codigo-painel.service";

const sha256 = (t: string) =>
  crypto.createHash("sha256").update(t).digest("hex");
const MIN = 60_000;
const DIA = 24 * 60 * MIN;

describe("CodigoPainelService", () => {
  const prisma = {
    codigoLoginPainel: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    aparelhoPainel: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const mail = { enviarCodigoPainel: jest.fn() };
  let config: Record<string, string | undefined>;
  let service: CodigoPainelService;
  const carla = {
    id: "admin-1",
    nome: "Carla",
    email: "carla@saquarema.rj.gov.br",
  };

  /** Último código enviado por e-mail (o mock do MailService recebe o código cru). */
  const codigoEnviado = () =>
    mail.enviarCodigoPainel.mock.calls.at(-1)?.[2] as string;

  /** Registro como o banco devolveria, para um desafio com o código informado. */
  function registro(codigo: string, extra: Record<string, unknown> = {}) {
    return {
      id: "desafio-1",
      adminId: "admin-1",
      codigoHash: sha256(`desafio-1:${codigo}`),
      expiraEm: new Date(Date.now() + 5 * MIN),
      tentativas: 0,
      reenvios: 0,
      enviadoEm: new Date(Date.now() - 2 * MIN),
      usadoEm: null,
      createdAt: new Date("2026-12-12T10:00:00Z"),
      admin: { nome: carla.nome, email: carla.email },
      ...extra,
    };
  }

  async function erroDe(p: Promise<unknown>): Promise<HttpException> {
    try {
      await p;
    } catch (e) {
      return e as HttpException;
    }
    throw new Error("deveria ter falhado");
  }

  beforeEach(() => {
    jest.clearAllMocks();
    config = {};
    prisma.codigoLoginPainel.updateMany.mockResolvedValue({ count: 1 });
    mail.enviarCodigoPainel.mockResolvedValue(undefined);
    service = new CodigoPainelService(
      prisma as unknown as PrismaService,
      mail as unknown as MailService,
      { get: jest.fn((k: string) => config[k]) } as unknown as ConfigService,
    );
  });

  describe("criarDesafio", () => {
    it("grava só hashes, vale 10 minutos, manda o código de 6 dígitos e mascara o e-mail", async () => {
      const antes = Date.now();
      const r = await service.criarDesafio(carla);

      expect(r.emailMascarado).toBe("ca***@saquarema.rj.gov.br");
      expect(codigoEnviado()).toMatch(/^\d{6}$/);
      expect(mail.enviarCodigoPainel).toHaveBeenCalledWith(
        carla.email,
        carla.nome,
        codigoEnviado(),
      );

      const dados = prisma.codigoLoginPainel.create.mock.calls[0][0].data;
      expect(JSON.stringify(dados)).not.toContain(r.desafio);
      expect(JSON.stringify(dados)).not.toContain(`"${codigoEnviado()}"`);
      expect(dados.desafioHash).toBe(sha256(r.desafio));
      expect(dados.codigoHash).toBe(sha256(`${dados.id}:${codigoEnviado()}`));
      expect(dados.expiraEm.getTime()).toBeGreaterThanOrEqual(antes + 10 * MIN);
      expect(dados.expiraEm.getTime()).toBeLessThanOrEqual(
        Date.now() + 10 * MIN,
      );
      expect(prisma.codigoLoginPainel.deleteMany).toHaveBeenCalledWith({
        where: { adminId: "admin-1", expiraEm: { lt: expect.any(Date) } },
      });
    });

    it("se o e-mail não sai, apaga o desafio e avisa a pessoa", async () => {
      mail.enviarCodigoPainel.mockRejectedValueOnce(new Error("SMTP fora"));
      const e = await erroDe(service.criarDesafio(carla));
      expect(e).toBeInstanceOf(ServiceUnavailableException);
      expect(e.message).toBe(
        "Não foi possível enviar o código agora. Tente de novo em instantes.",
      );
      const id = prisma.codigoLoginPainel.create.mock.calls[0][0].data.id;
      expect(prisma.codigoLoginPainel.delete).toHaveBeenCalledWith({
        where: { id },
      });
    });
  });

  describe("conferirCodigo", () => {
    it("código certo devolve o adminId gravado no desafio (e quando foi pedido) e marca como usado", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(registro("123456"));
      await expect(
        service.conferirCodigo("desafio-cru", "123456"),
      ).resolves.toEqual({
        adminId: "admin-1",
        criadoEm: new Date("2026-12-12T10:00:00Z"),
      });
      expect(prisma.codigoLoginPainel.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { desafioHash: sha256("desafio-cru") },
        }),
      );
      expect(prisma.codigoLoginPainel.updateMany).toHaveBeenCalledWith({
        where: { id: "desafio-1", usadoEm: null },
        data: { usadoEm: expect.any(Date) },
      });
    });

    it("código errado soma uma tentativa e diz que está incorreto", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(
        registro("123456", { tentativas: 1 }),
      );
      const e = await erroDe(service.conferirCodigo("desafio-cru", "654321"));
      expect(e).toBeInstanceOf(UnauthorizedException);
      expect(e.message).toBe(
        "Código incorreto. Confira o e-mail e tente de novo.",
      );
      expect(prisma.codigoLoginPainel.update).toHaveBeenCalledWith({
        where: { id: "desafio-1" },
        data: { tentativas: { increment: 1 } },
      });
    });

    it("o 5º código errado invalida o desafio", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(
        registro("123456", { tentativas: 4 }),
      );
      const e = await erroDe(service.conferirCodigo("desafio-cru", "654321"));
      expect(e.getResponse()).toMatchObject({
        message: "O código venceu. Entre de novo com sua senha.",
        codigo: CODIGO_PAINEL_VENCIDO,
      });
    });

    it.each([
      ["inexistente", null],
      [
        "vencido",
        registro("123456", { expiraEm: new Date(Date.now() - 1000) }),
      ],
      ["já usado", registro("123456", { usadoEm: new Date() })],
      ["com 5 erros", registro("123456", { tentativas: 5 })],
    ])("desafio %s: venceu, mesmo com o código certo", async (_caso, reg) => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(reg);
      const e = await erroDe(service.conferirCodigo("desafio-cru", "123456"));
      expect(e).toBeInstanceOf(UnauthorizedException);
      expect(e.getResponse()).toMatchObject({ codigo: CODIGO_PAINEL_VENCIDO });
    });

    it("código certo usado duas vezes ao mesmo tempo: só o primeiro entra", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(registro("123456"));
      prisma.codigoLoginPainel.updateMany.mockResolvedValueOnce({ count: 0 });
      const e = await erroDe(service.conferirCodigo("desafio-cru", "123456"));
      expect(e.getResponse()).toMatchObject({ codigo: CODIGO_PAINEL_VENCIDO });
    });
  });

  describe("reenviar", () => {
    it("antes de 60 s do último envio: pede para esperar", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(
        registro("123456", { enviadoEm: new Date(Date.now() - 20_000) }),
      );
      const e = await erroDe(service.reenviar("desafio-cru"));
      expect(e.getStatus()).toBe(429);
      expect(e.message).toBe("Aguarde um minuto para pedir outro código.");
      expect(mail.enviarCodigoPainel).not.toHaveBeenCalled();
    });

    it("depois de 3 reenvios: volta para a senha", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(
        registro("123456", { reenvios: 3 }),
      );
      const e = await erroDe(service.reenviar("desafio-cru"));
      expect(e.getStatus()).toBe(429);
      expect(e.message).toBe(
        "Você já pediu código demais. Entre de novo com sua senha.",
      );
    });

    it("desafio vencido não reenvia", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(null);
      const e = await erroDe(service.reenviar("desafio-cru"));
      expect(e.getResponse()).toMatchObject({ codigo: CODIGO_PAINEL_VENCIDO });
    });

    it("dentro do limite: código novo substitui o anterior, zera as tentativas e renova o prazo", async () => {
      prisma.codigoLoginPainel.findUnique.mockResolvedValue(
        registro("123456", { reenvios: 1, tentativas: 2 }),
      );
      await expect(service.reenviar("desafio-cru")).resolves.toEqual({
        emailMascarado: "ca***@saquarema.rj.gov.br",
      });
      const novo = codigoEnviado();
      expect(novo).toMatch(/^\d{6}$/);
      expect(prisma.codigoLoginPainel.update).toHaveBeenCalledWith({
        where: { id: "desafio-1" },
        data: {
          codigoHash: sha256(`desafio-1:${novo}`),
          tentativas: 0,
          reenvios: { increment: 1 },
          enviadoEm: expect.any(Date),
          expiraEm: expect.any(Date),
        },
      });
    });
  });

  describe("aparelho lembrado", () => {
    const marcos = { senhaAlteradaEm: null, sessoesEncerradasEm: null };
    const aparelho = (extra: Record<string, unknown> = {}) => ({
      id: "ap-1",
      adminId: "admin-1",
      expiraEm: new Date(Date.now() + 10 * DIA),
      createdAt: new Date(Date.now() - 20 * DIA),
      ...extra,
    });

    it("sem token, não vale", async () => {
      await expect(
        service.aparelhoValido("admin-1", undefined, marcos),
      ).resolves.toBe(false);
      expect(prisma.aparelhoPainel.findUnique).not.toHaveBeenCalled();
    });

    it("token desconhecido não vale", async () => {
      prisma.aparelhoPainel.findUnique.mockResolvedValue(null);
      await expect(
        service.aparelhoValido("admin-1", "tok", marcos),
      ).resolves.toBe(false);
    });

    it("aparelho de outra pessoa do painel não pula o código de quem está entrando", async () => {
      prisma.aparelhoPainel.findUnique.mockResolvedValue(
        aparelho({ adminId: "gestor-9" }),
      );
      await expect(
        service.aparelhoValido("admin-1", "tok", marcos),
      ).resolves.toBe(false);
    });

    it("vencido não vale", async () => {
      prisma.aparelhoPainel.findUnique.mockResolvedValue(
        aparelho({ expiraEm: new Date(Date.now() - 1000) }),
      );
      await expect(
        service.aparelhoValido("admin-1", "tok", marcos),
      ).resolves.toBe(false);
    });

    it('lembrado antes de trocar a senha ou de "sair de todos" não vale', async () => {
      prisma.aparelhoPainel.findUnique.mockResolvedValue(aparelho());
      await expect(
        service.aparelhoValido("admin-1", "tok", {
          senhaAlteradaEm: new Date(Date.now() - DIA),
          sessoesEncerradasEm: null,
        }),
      ).resolves.toBe(false);
      await expect(
        service.aparelhoValido("admin-1", "tok", {
          senhaAlteradaEm: null,
          sessoesEncerradasEm: new Date(Date.now() - DIA),
        }),
      ).resolves.toBe(false);
    });

    it("válido: vale e registra o uso", async () => {
      prisma.aparelhoPainel.findUnique.mockResolvedValue(aparelho());
      await expect(
        service.aparelhoValido("admin-1", "tok", {
          senhaAlteradaEm: new Date(Date.now() - 25 * DIA),
          sessoesEncerradasEm: null,
        }),
      ).resolves.toBe(true);
      expect(prisma.aparelhoPainel.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: sha256("tok") },
      });
      expect(prisma.aparelhoPainel.update).toHaveBeenCalledWith({
        where: { id: "ap-1" },
        data: { ultimoUsoEm: expect.any(Date) },
      });
    });

    it("criarAparelho grava só o hash, por 30 dias", async () => {
      const token = await service.criarAparelho("admin-1");
      const dados = prisma.aparelhoPainel.create.mock.calls[0][0].data;
      expect(token.length).toBeGreaterThanOrEqual(40);
      expect(dados).toEqual({
        adminId: "admin-1",
        tokenHash: sha256(token),
        expiraEm: expect.any(Date),
      });
      expect(
        Math.abs(dados.expiraEm.getTime() - (Date.now() + 30 * DIA)),
      ).toBeLessThan(5000);
      expect(prisma.aparelhoPainel.deleteMany).toHaveBeenCalledWith({
        where: { adminId: "admin-1", expiraEm: { lt: expect.any(Date) } },
      });
    });
  });

  it("codigoDesligado só com PAINEL_CODIGO_EMAIL=desligado", () => {
    expect(service.codigoDesligado()).toBe(false);
    config.PAINEL_CODIGO_EMAIL = "sim";
    expect(service.codigoDesligado()).toBe(false);
    config.PAINEL_CODIGO_EMAIL = " Desligado ";
    expect(service.codigoDesligado()).toBe(true);
  });
});

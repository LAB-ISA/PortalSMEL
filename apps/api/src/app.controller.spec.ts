import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma/prisma.service';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let prisma: { $queryRaw: jest.Mock };

  beforeEach(async () => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([{ ok: 1 }]) };
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('deve retornar status ok no healthcheck, com o banco e um timestamp ISO válido', async () => {
    const result = await appController.check();
    expect(result.service).toBe('festival-verao-back');
    expect(result.status).toBe('ok');
    expect(result.banco).toBe('ok');
    expect(() => new Date(result.timestamp).toISOString()).not.toThrow();
  });

  it('com o banco fora do ar responde 503 (para o monitor avisar), sem detalhe do erro', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error("Can't reach database server at 127.0.0.1:3306"));
    const erro = await appController.check().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ServiceUnavailableException);
    expect((erro as ServiceUnavailableException).getStatus()).toBe(503);
    expect(JSON.stringify((erro as ServiceUnavailableException).getResponse())).not.toContain('127.0.0.1');
    expect((erro as ServiceUnavailableException).getResponse()).toMatchObject({ status: 'falha', banco: 'indisponivel' });
  });

  it('banco que não responde em 3 segundos conta como fora do ar', async () => {
    jest.useFakeTimers();
    prisma.$queryRaw.mockReturnValue(new Promise(() => undefined));
    const resultado = appController.check().catch((e: unknown) => e);
    await jest.advanceTimersByTimeAsync(3100);
    expect(await resultado).toBeInstanceOf(ServiceUnavailableException);
    jest.useRealTimers();
  });
});

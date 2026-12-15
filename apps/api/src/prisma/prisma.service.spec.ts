import { Prisma } from '@prisma/client';
import { OPCOES_PRISMA, PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(() => {
    service = new PrismaService();
  });

  it('deve conectar ao banco no onModuleInit', async () => {
    const connectSpy = jest
      .spyOn(service, '$connect')
      .mockResolvedValueOnce(undefined);

    await service.onModuleInit();
    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('deve desconectar do banco no onModuleDestroy', async () => {
    const disconnectSpy = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValueOnce(undefined);

    await service.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('deve propagar erro caso a conexão inicial falhe no onModuleInit', async () => {
    jest
      .spyOn(service, '$connect')
      .mockRejectedValueOnce(new Error('Falha de conexão MySQL'));

    await expect(service.onModuleInit()).rejects.toThrow(
      'Falha de conexão MySQL',
    );
  });

  it('usa READ COMMITTED nas transações: a contagem depois do FOR UPDATE enxerga o que já foi gravado', () => {
    // Em REPEATABLE READ (padrão do MySQL) a foto da transação nasce na primeira leitura, antes da trava da categoria,
    // e a contagem de vagas não via as inscrições gravadas no meio: o teste de carga encheu 38 de 20 vagas.
    expect(OPCOES_PRISMA.transactionOptions?.isolationLevel).toBe(
      Prisma.TransactionIsolationLevel.ReadCommitted,
    );
  });
});

import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Transações em READ COMMITTED (ADR-0004). As que controlam vagas fazem `SELECT ... FOR UPDATE` na categoria e depois
 * contam as inscrições; em REPEATABLE READ (padrão do MySQL) a contagem lia a foto tirada na primeira leitura da
 * transação, antes da trava, e várias pessoas ao mesmo tempo passavam do limite de vagas.
 */
export const OPCOES_PRISMA = {
  transactionOptions: {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  },
} satisfies Prisma.PrismaClientOptions;

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super(OPCOES_PRISMA);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

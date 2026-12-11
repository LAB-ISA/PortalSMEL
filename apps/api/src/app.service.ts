import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

const SERVICO = 'festival-verao-back';
const LIMITE_BANCO_MS = 3000;

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  /** API no ar e banco respondendo. Banco fora (ou lento demais) devolve 503, para o monitor avisar. */
  async getHealthCheck() {
    await this.verificarBanco();
    return {
      service: SERVICO,
      status: 'ok',
      banco: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  private async verificarBanco(): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise<never>((_, rejeitar) => {
          timer = setTimeout(() => rejeitar(new Error('timeout')), LIMITE_BANCO_MS);
        }),
      ]);
    } catch {
      throw new ServiceUnavailableException({
        message: 'Banco de dados indisponível.',
        service: SERVICO,
        status: 'falha',
        banco: 'indisponivel',
        timestamp: new Date().toISOString(),
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global evita precisar importar o PrismaModule manualmente em cada novo módulo de domínio
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}

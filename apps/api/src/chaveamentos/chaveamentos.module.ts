import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { HistoricoModule } from '../historico/historico.module';
import { ChaveamentosController } from './chaveamentos.controller';
import { ChaveamentosService } from './chaveamentos.service';

@Module({
  imports: [AdminAuthModule, HistoricoModule],
  controllers: [ChaveamentosController],
  providers: [ChaveamentosService],
})
export class ChaveamentosModule {}

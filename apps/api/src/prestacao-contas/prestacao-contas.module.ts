import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { PrestacaoContasController } from './prestacao-contas.controller';
import { PrestacaoContasService } from './prestacao-contas.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [PrestacaoContasController],
  providers: [PrestacaoContasService],
})
export class PrestacaoContasModule {}

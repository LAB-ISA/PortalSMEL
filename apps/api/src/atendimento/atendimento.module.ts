import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { HistoricoModule } from '../historico/historico.module';
import { LgpdModule } from '../lgpd/lgpd.module';
import { UsersModule } from '../users/users.module';
import { AtendimentoController } from './atendimento.controller';
import { AtendimentoService } from './atendimento.service';

@Module({
  imports: [AdminAuthModule, UsersModule, LgpdModule, HistoricoModule],
  controllers: [AtendimentoController],
  providers: [AtendimentoService],
})
export class AtendimentoModule {}

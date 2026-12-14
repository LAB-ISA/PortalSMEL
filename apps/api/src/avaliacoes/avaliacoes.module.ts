import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { UsersModule } from '../users/users.module';
import { AdminAvaliacoesController, AvaliacoesController } from './avaliacoes.controller';
import { AvaliacoesService } from './avaliacoes.service';

@Module({
  imports: [AdminAuthModule, UsersModule],
  controllers: [AvaliacoesController, AdminAvaliacoesController],
  providers: [AvaliacoesService],
})
export class AvaliacoesModule {}

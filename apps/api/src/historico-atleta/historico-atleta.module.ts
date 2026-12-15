import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { HistoricoAtletaController } from './historico-atleta.controller';
import { HistoricoAtletaService } from './historico-atleta.service';

@Module({
  imports: [UsersModule],
  controllers: [HistoricoAtletaController],
  providers: [HistoricoAtletaService],
})
export class HistoricoAtletaModule {}

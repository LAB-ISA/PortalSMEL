import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { HistoricoModule } from '../historico/historico.module';
import { UsersModule } from '../users/users.module';
import { AoVivoCache } from './ao-vivo.cache';
import { ChavePublicaService } from './chave-publica.service';
import { AoVivoController, MinhaChaveController } from './chave-publica.controller';
import { ChaveamentosController } from './chaveamentos.controller';
import { ChaveamentosService } from './chaveamentos.service';

@Module({
  imports: [AdminAuthModule, HistoricoModule, UsersModule],
  controllers: [ChaveamentosController, AoVivoController, MinhaChaveController],
  providers: [ChaveamentosService, ChavePublicaService, AoVivoCache],
})
export class ChaveamentosModule {}

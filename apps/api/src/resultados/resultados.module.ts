import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminResultadosController } from './admin-resultados.controller';
import { ResultadosController } from './resultados.controller';
import { ResultadosService } from './resultados.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [ResultadosController, AdminResultadosController],
  providers: [ResultadosService],
})
export class ResultadosModule {}

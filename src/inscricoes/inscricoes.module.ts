import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { FilaEsperaService } from './fila-espera.service';
import { InscricoesController } from './inscricoes.controller';
import { InscricoesService } from './inscricoes.service';

@Module({
  imports: [UsersModule],
  controllers: [InscricoesController],
  providers: [InscricoesService, FilaEsperaService],
  exports: [InscricoesService, FilaEsperaService],
})
export class InscricoesModule {}
